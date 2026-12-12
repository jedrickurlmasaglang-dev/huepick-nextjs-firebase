"use client";

import React, { useState, useEffect } from "react";
import { auth, db } from "@/lib/firebase";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  deleteUser,
  User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  setDoc,
  query,
  orderBy,
  serverTimestamp,
} from "firebase/firestore";
import {
  Lock,
  Unlock,
  RefreshCw,
  Save,
  Trash2,
  Edit3,
  MessageSquare,
  Send,
  LogOut,
  User,
  Copy,
  Check,
  Sliders,
  Sparkles,
} from "lucide-react";

interface PaletteItem {
  id: string;
  title: string;
  colors: string[];
  locked: boolean[];
  userId: string;
  authorName: string;
}

interface CommentItem {
  id: string;
  paletteId: string;
  userId: string;
  authorName: string;
  text: string;
}

function randomHex(): string {
  return (
    "#" +
    Math.floor(Math.random() * 16777215)
      .toString(16)
      .padStart(6, "0")
      .toUpperCase()
  );
}

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const c = (1 - Math.abs(2 * lNorm - 1)) * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = lNorm - c / 2;
  let r = 0,
    g = 0,
    b = 0;

  if (h >= 0 && h < 60) {
    r = c;
    g = x;
    b = 0;
  } else if (h >= 60 && h < 120) {
    r = x;
    g = c;
    b = 0;
  } else if (h >= 120 && h < 180) {
    r = 0;
    g = c;
    b = x;
  } else if (h >= 180 && h < 240) {
    r = 0;
    g = x;
    b = c;
  } else if (h >= 240 && h < 300) {
    r = x;
    g = 0;
    b = c;
  } else {
    r = c;
    g = 0;
    b = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, "0")
      .toUpperCase();

  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function getContrastLabel(hex: string): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 135 ? "Dark Text (AAA)" : "Light Text (AAA)";
}

export default function HuePickPage() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [isRegister, setIsRegister] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [editingProfile, setEditingProfile] = useState(false);
  const [newName, setNewName] = useState("");

  const [paletteTitle, setPaletteTitle] = useState("Midnight Neon");
  const [colors, setColors] = useState<string[]>([
    "#7C3AED",
    "#A855F7",
    "#EC4899",
    "#3B82F6",
    "#1E1B4B",
  ]);
  const [locked, setLocked] = useState<boolean[]>([
    false,
    false,
    false,
    false,
    false,
  ]);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [editingPaletteId, setEditingPaletteId] = useState<string | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const [palettes, setPalettes] = useState<PaletteItem[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setNewName(currentUser?.displayName || "");
    });
    fetchPalettes();
    fetchComments();
    return () => unsub();
  }, []);

  // USER CRUD
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    try {
      if (isRegister) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        const nameToUse = displayName.trim() || email.split("@")[0];
        await updateProfile(cred.user, { displayName: nameToUse });
        await setDoc(doc(db, "users", cred.user.uid), {
          uid: cred.user.uid,
          email,
          displayName: nameToUse,
          createdAt: serverTimestamp(),
        });
        setUser({ ...cred.user, displayName: nameToUse });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
      setEmail("");
      setPassword("");
      setDisplayName("");
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed");
    }
  };

  const handleUpdateUser = async () => {
    if (!user || !newName.trim()) return;
    await updateProfile(user, { displayName: newName.trim() });
    await setDoc(
      doc(db, "users", user.uid),
      { displayName: newName.trim(), email: user.email },
      { merge: true }
    );
    setEditingProfile(false);
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    await deleteDoc(doc(db, "users", user.uid));
    await deleteUser(user);
  };

  // PALETTE GENERATOR & SLIDERS
  const generatePalette = () => {
    setColors((prev) =>
      prev.map((hex, i) => (locked[i] ? hex : randomHex()))
    );
  };

  const toggleLock = (index: number) => {
    setLocked((prev) => prev.map((val, i) => (i === index ? !val : val)));
  };

  const activeHsl = hexToHsl(colors[selectedIndex]);

  const updateActiveHsl = (key: "h" | "s" | "l", value: number) => {
    const updated = { ...activeHsl, [key]: value };
    const newHex = hslToHex(updated.h, updated.s, updated.l);
    setColors((prev) =>
      prev.map((c, i) => (i === selectedIndex ? newHex : c))
    );
  };

  const copyColor = (hex: string) => {
    navigator.clipboard.writeText(hex);
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1200);
  };

  // PALETTE CRUD
  const fetchPalettes = async () => {
    const q = query(collection(db, "palettes"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    setPalettes(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaletteItem, "id">) }))
    );
  };

  const handleSavePalette = async () => {
    if (!user) {
      alert("Please log in first to save palettes.");
      return;
    }
    if (editingPaletteId) {
      await updateDoc(doc(db, "palettes", editingPaletteId), {
        title: paletteTitle || "Untitled Palette",
        colors,
        locked,
      });
      setEditingPaletteId(null);
    } else {
      await addDoc(collection(db, "palettes"), {
        title: paletteTitle || "Untitled Palette",
        colors,
        locked,
        userId: user.uid,
        authorName: user.displayName || user.email?.split("@")[0] || "Designer",
        createdAt: serverTimestamp(),
      });
    }
    fetchPalettes();
  };

  const handleEditPalette = (item: PaletteItem) => {
    setEditingPaletteId(item.id);
    setPaletteTitle(item.title);
    setColors(item.colors);
    setLocked(item.locked || [false, false, false, false, false]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDeletePalette = async (id: string) => {
    await deleteDoc(doc(db, "palettes", id));
    fetchPalettes();
  };

  // COMMENT CRUD
  const fetchComments = async () => {
    const q = query(collection(db, "comments"), orderBy("createdAt", "asc"));
    const snap = await getDocs(q);
    setComments(
      snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentItem, "id">) }))
    );
  };

  const handleAddComment = async (paletteId: string) => {
    if (!user) {
      alert("Please log in to post a comment.");
      return;
    }
    const text = (commentInputs[paletteId] || "").trim();
    if (!text) return;

    await addDoc(collection(db, "comments"), {
      paletteId,
      userId: user.uid,
      authorName: user.displayName || user.email?.split("@")[0] || "User",
      text,
      createdAt: serverTimestamp(),
    });
    setCommentInputs((prev) => ({ ...prev, [paletteId]: "" }));
    fetchComments();
  };

  const handleUpdateComment = async (commentId: string) => {
    if (!editingCommentText.trim()) return;
    await updateDoc(doc(db, "comments", commentId), {
      text: editingCommentText.trim(),
    });
    setEditingCommentId(null);
    setEditingCommentText("");
    fetchComments();
  };

  const handleDeleteComment = async (commentId: string) => {
    await deleteDoc(doc(db, "comments", commentId));
    fetchComments();
  };

  return (
    <div className="min-h-screen bg-[#0B0D14] text-slate-100">
      {/* NAVBAR */}
      <header className="border-b border-slate-800 bg-[#0F121D]/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-500 via-purple-500 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/20">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-purple-400">
                HuePick
              </h1>
              <p className="text-xs text-slate-400">Color Palette Generator</p>
            </div>
          </div>

          {user ? (
            <div className="flex items-center gap-3">
              {editingProfile ? (
                <div className="flex items-center gap-2">
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-sm"
                  />
                  <button
                    onClick={handleUpdateUser}
                    className="bg-purple-600 hover:bg-purple-500 px-3 py-1 rounded-lg text-xs font-medium"
                  >
                    Save
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl">
                  <User className="w-4 h-4 text-purple-400" />
                  <span className="text-sm font-medium">
                    {user.displayName || user.email}
                  </span>
                  <button
                    onClick={() => setEditingProfile(true)}
                    title="Edit Account Name"
                    className="text-slate-400 hover:text-purple-400"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <button
                onClick={() => signOut(auth)}
                className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-xl text-sm"
              >
                <LogOut className="w-4 h-4" /> Logout
              </button>

              <button
                onClick={handleDeleteAccount}
                title="Delete Account"
                className="text-xs text-rose-400 hover:text-rose-300 px-2 py-1"
              >
                Delete Account
              </button>
            </div>
          ) : (
            <span className="text-xs text-slate-400">
              Sign in below to save palettes & comment
            </span>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-10">
        {/* USER AUTH CARD (When Logged Out) */}
        {!user && (
          <section className="bg-[#121624] border border-slate-800 rounded-2xl p-6 max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-purple-400 mb-1">
              {isRegister ? "Create HuePick Account" : "Sign In to HuePick"}
            </h2>
            <p className="text-xs text-slate-400 mb-4">
              Manage your color palettes and join community discussions.
            </p>
            <form onSubmit={handleAuth} className="space-y-3">
              {isRegister && (
                <input
                  type="text"
                  placeholder="Display Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                  required
                />
              )}
              <input
                type="email"
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                required
              />
              <input
                type="password"
                placeholder="Password (min 6 characters)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2 text-sm"
                required
              />
              {authError && (
                <p className="text-xs text-rose-400">{authError}</p>
              )}
              <button
                type="submit"
                className="w-full bg-purple-600 hover:bg-purple-500 text-white font-medium py-2 rounded-xl text-sm transition"
              >
                {isRegister ? "Register" : "Login"}
              </button>
            </form>
            <button
              onClick={() => setIsRegister(!isRegister)}
              className="mt-3 text-xs text-purple-400 hover:underline w-full text-center"
            >
              {isRegister
                ? "Already have an account? Login"
                : "Need an account? Register"}
            </button>
          </section>
        )}

        {/* PALETTE STUDIO */}
        <section className="bg-[#121624] border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-[240px]">
              <input
                type="text"
                value={paletteTitle}
                onChange={(e) => setPaletteTitle(e.target.value)}
                placeholder="Palette Name..."
                className="bg-slate-900 border border-slate-700 rounded-xl px-4 py-2 text-sm font-medium focus:outline-none focus:border-purple-500"
              />
              {editingPaletteId && (
                <span className="text-xs bg-purple-500/20 text-purple-300 px-2.5 py-1 rounded-full">
                  Editing Mode
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={generatePalette}
                className="flex items-center gap-2 bg-slate-800 hover:bg-slate-700 px-4 py-2 rounded-xl text-sm font-medium transition"
              >
                <RefreshCw className="w-4 h-4 text-purple-400" />
                Generate
              </button>
              <button
                onClick={handleSavePalette}
                className="flex items-center gap-2 bg-purple-600 hover:bg-purple-500 px-4 py-2 rounded-xl text-sm font-medium transition shadow-lg shadow-purple-600/20"
              >
                <Save className="w-4 h-4" />
                {editingPaletteId ? "Update Palette" : "Save Palette"}
              </button>
            </div>
          </div>

          {/* 5 COLOR SWATCHES */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            {colors.map((hex, index) => (
              <div
                key={index}
                onClick={() => setSelectedIndex(index)}
                className={`rounded-2xl overflow-hidden border-2 transition cursor-pointer ${
                  selectedIndex === index
                    ? "border-purple-400 scale-[1.02]"
                    : "border-slate-800"
                }`}
              >
                <div
                  className="h-40 flex flex-col justify-between p-3"
                  style={{ backgroundColor: hex }}
                >
                  <div className="flex justify-between items-center">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleLock(index);
                      }}
                      className="p-1.5 rounded-lg bg-black/35 text-white hover:bg-black/55"
                    >
                      {locked[index] ? (
                        <Lock className="w-4 h-4" />
                      ) : (
                        <Unlock className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        copyColor(hex);
                      }}
                      className="p-1.5 rounded-lg bg-black/35 text-white hover:bg-black/55"
                    >
                      {copiedHex === hex ? (
                        <Check className="w-4 h-4 text-emerald-300" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <span className="self-start text-[11px] font-medium px-2 py-0.5 rounded-md bg-black/40 text-white">
                    {getContrastLabel(hex)}
                  </span>
                </div>
                <div className="bg-slate-900 px-3 py-2.5 flex items-center justify-between">
                  <span className="font-mono text-sm font-semibold">{hex}</span>
                  <span className="text-[11px] text-slate-400">
                    Swatch {index + 1}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* FINE-TUNE SLIDERS FOR SELECTED SWATCH */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-purple-300 mb-3">
              <Sliders className="w-4 h-4" />
              Fine-Tune Swatch {selectedIndex + 1} ({colors[selectedIndex]})
            </div>
            <div className="grid sm:grid-cols-3 gap-4 text-xs">
              <div>
                <div className="flex justify-between mb-1 text-slate-400">
                  <span>Hue</span>
                  <span>{activeHsl.h}°</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={activeHsl.h}
                  onChange={(e) => updateActiveHsl("h", Number(e.target.value))}
                  className="w-full accent-purple-500"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1 text-slate-400">
                  <span>Saturation</span>
                  <span>{activeHsl.s}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={activeHsl.s}
                  onChange={(e) => updateActiveHsl("s", Number(e.target.value))}
                  className="w-full accent-purple-500"
                />
              </div>
              <div>
                <div className="flex justify-between mb-1 text-slate-400">
                  <span>Lightness / Contrast</span>
                  <span>{activeHsl.l}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={95}
                  value={activeHsl.l}
                  onChange={(e) => updateActiveHsl("l", Number(e.target.value))}
                  className="w-full accent-purple-500"
                />
              </div>
            </div>
          </div>
        </section>

        {/* SAVED & COMMUNITY PALETTES + COMMENTS */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-slate-100">
              Community & Saved Palettes
            </h2>
            <span className="text-xs text-slate-400">
              {palettes.length} palette(s) in Firestore
            </span>
          </div>

          {palettes.length === 0 ? (
            <div className="bg-[#121624] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
              No palettes saved yet. Log in above and click{" "}
              <span className="text-purple-400 font-medium">Save Palette</span>{" "}
              to create your first one!
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-6">
              {palettes.map((palette) => {
                const paletteComments = comments.filter(
                  (c) => c.paletteId === palette.id
                );
                return (
                  <div
                    key={palette.id}
                    className="bg-[#121624] border border-slate-800 rounded-2xl p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-semibold text-base">
                          {palette.title}
                        </h3>
                        <p className="text-xs text-slate-400">
                          by {palette.authorName}
                        </p>
                      </div>
                      {user?.uid === palette.userId && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEditPalette(palette)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-purple-300"
                            title="Edit Palette"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeletePalette(palette.id)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950 text-rose-400"
                            title="Delete Palette"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* SWATCH STRIP */}
                    <div className="grid grid-cols-5 h-20 rounded-xl overflow-hidden border border-slate-800">
                      {palette.colors.map((c, idx) => (
                        <div
                          key={idx}
                          onClick={() => copyColor(c)}
                          style={{ backgroundColor: c }}
                          className="flex items-end justify-center pb-1.5 cursor-pointer group"
                          title={`Click to copy ${c}`}
                        >
                          <span className="text-[10px] font-mono bg-black/50 text-white px-1.5 py-0.5 rounded opacity-90 group-hover:opacity-100">
                            {c}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* COMMENTS SECTION */}
                    <div className="border-t border-slate-800 pt-3 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                        <MessageSquare className="w-3.5 h-3.5 text-purple-400" />
                        Comments ({paletteComments.length})
                      </div>

                      <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                        {paletteComments.map((comment) => (
                          <div
                            key={comment.id}
                            className="bg-slate-900/90 rounded-xl px-3 py-2 text-xs flex items-start justify-between gap-2"
                          >
                            <div className="flex-1">
                              <span className="font-semibold text-purple-300 mr-2">
                                {comment.authorName}:
                              </span>
                              {editingCommentId === comment.id ? (
                                <div className="mt-1 flex gap-1.5">
                                  <input
                                    value={editingCommentText}
                                    onChange={(e) =>
                                      setEditingCommentText(e.target.value)
                                    }
                                    className="flex-1 bg-slate-800 border border-slate-700 rounded px-2 py-1"
                                  />
                                  <button
                                    onClick={() =>
                                      handleUpdateComment(comment.id)
                                    }
                                    className="bg-purple-600 px-2 py-1 rounded text-white"
                                  >
                                    Save
                                  </button>
                                </div>
                              ) : (
                                <span className="text-slate-300">
                                  {comment.text}
                                </span>
                              )}
                            </div>

                            {user?.uid === comment.userId && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  onClick={() => {
                                    setEditingCommentId(comment.id);
                                    setEditingCommentText(comment.text);
                                  }}
                                  className="text-slate-400 hover:text-purple-300"
                                >
                                  <Edit3 className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() =>
                                    handleDeleteComment(comment.id)
                                  }
                                  className="text-slate-400 hover:text-rose-400"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Write a comment..."
                          value={commentInputs[palette.id] || ""}
                          onChange={(e) =>
                            setCommentInputs((prev) => ({
                              ...prev,
                              [palette.id]: e.target.value,
                            }))
                          }
                          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-purple-500"
                        />
                        <button
                          onClick={() => handleAddComment(palette.id)}
                          className="bg-purple-600 hover:bg-purple-500 px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}