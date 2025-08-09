"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { io, Socket } from "socket.io-client";

type User = {
  id: string;
  name: string;
  profile_pic_url: string | null;
  isFollowing?: boolean;
};

type AnimationFeed = {
  type: "ANIMATION";
  id: string;
  title: string;
  video_url: string;
  user: User;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
};

type PhotoFeed = {
  type: "PHOTO";
  id: string;
  url: string;
  caption: string;
  user: User;
  likesCount: number;
  commentsCount: number;
  isLiked: boolean;
};

type FeedItem = AnimationFeed | PhotoFeed;

type Comment = {
  id: string;
  text: string;
  user: User;
  created_at: string;
};

const SOCKET_URL = "http://localhost:8080";

const FeedPage = () => {
  const [feed, setFeed] = useState<FeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [token, setToken] = useState<string | null>(null);

  // Socket state
  const [socket, setSocket] = useState<Socket | null>(null);

  // Inline comments state
  const [openCommentsForId, setOpenCommentsForId] = useState<string | null>(
    null
  );
  const [commentsMap, setCommentsMap] = useState<Record<string, Comment[]>>({});
  const [commentText, setCommentText] = useState("");
  const [commentLoading, setCommentLoading] = useState(false);
  const [followLoadingId, setFollowLoadingId] = useState<string | null>(null);

  useEffect(() => {
    // Connect to socket.io server
    const s = io(SOCKET_URL, { transports: ["websocket"] });
    setSocket(s);

    // Cleanup on unmount
    return () => {
      s.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!socket) return;

    socket.on("likeUpdate", (data) => {
      setFeed((prev) =>
        prev.map((f) =>
          f.id === data.targetId
            ? {
                ...f,
                likesCount:
                  data.action === "LIKE"
                    ? f.likesCount + 1
                    : data.action === "UNLIKE"
                    ? Math.max(0, f.likesCount - 1)
                    : f.likesCount,
                isLiked:
                  data.userId === localStorage.getItem("userId")
                    ? data.action === "LIKE"
                      ? true
                      : data.action === "UNLIKE"
                      ? false
                      : f.isLiked
                    : f.isLiked,
              }
            : f
        )
      );
    });

    socket.on("commentUpdate", (data) => {
      setCommentsMap((prev) => {
        // Only update if comments for this post are loaded
        if (openCommentsForId === data.targetId && data.action === "ADD") {
          return {
            ...prev,
            [data.targetId]: [data.comment, ...(prev[data.targetId] || [])],
          };
        }
        return prev;
      });
      setFeed((prev) =>
        prev.map((f) =>
          f.id === data.targetId
            ? { ...f, commentsCount: f.commentsCount + 1 }
            : f
        )
      );
    });

    return () => {
      socket.off("likeUpdate");
      socket.off("commentUpdate");
    };
  }, [socket]);

  useEffect(() => {
    if (!socket || feed.length === 0) return;
    feed.forEach((item) => {
      socket.emit("subscribeToTarget", item.id);
    });
  }, [socket, feed]);

  useEffect(() => {
    const t = localStorage.getItem("token");
    setToken(t);
    if (!t) {
      setLoading(false);
      setError("Please login to view the feed.");
      return;
    }
    const fetchFeed = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch("http://localhost:8080/feed?page=1&limit=10", {
          headers: {
            accept: "*/*",
            Authorization: `Bearer ${t}`,
          },
        });
        const data = await res.json();
        if (res.ok) {
          setFeed(data.data || []);
        } else {
          setError(data.message || "Failed to fetch feed");
        }
      } catch (err) {
        setError("Network error");
      }
      setLoading(false);
    };
    fetchFeed();
  }, []);

  // Fetch comments for a post
  const openComments = async (type: string, id: string) => {
    if (!token) return;
    setOpenCommentsForId(id);
    setCommentLoading(true);
    try {
      const res = await fetch(
        `http://localhost:8080/feed/comments/${type}/${id}?page=1&limit=10`,
        {
          headers: {
            accept: "application/json",
            Authorization: `Bearer ${token}`,
          },
        }
      );
      const data = await res.json();
      setCommentsMap((prev) => ({ ...prev, [id]: data.comments || [] }));
    } catch {
      setCommentsMap((prev) => ({ ...prev, [id]: [] }));
    }
    setCommentLoading(false);
  };

  // Post a new comment
  const postComment = async (type: string, id: string) => {
    if (!token || !commentText.trim()) return;
    setCommentLoading(true);
    try {
      const res = await fetch("http://localhost:8080/feed/comment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          accept: "*/*",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetId: id,
          targetType: type,
          text: commentText,
        }),
      });
      const data = await res.json();
      if (res.ok && data.comment) {
        setCommentsMap((prev) => ({
          ...prev,
          [id]: [data.comment, ...(prev[id] || [])],
        }));
        setCommentText("");
      }
    } catch {}
    setCommentLoading(false);
  };

  const handleLike = async (item: FeedItem) => {
    if (!token) return;
    try {
      if (!item.isLiked) {
        await fetch("http://localhost:8080/feed/like", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            accept: "*/*",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            targetId: item.id,
            targetType: item.type,
          }),
        });
      } else {
        await fetch(`http://localhost:8080/feed/unlike`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            accept: "*/*",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            targetId: item.id,
            targetType: item.type,
          }),
        });
      }
    } catch {}
  };

  const handleFollow = async (userId: string) => {
    if (!token) return;
    setFollowLoadingId(userId);
    try {
      await fetch("http://localhost:8080/feed/follow", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          accept: "*/*",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ followingId: userId }),
      });
      setFeed((prev) =>
        prev.map((item) =>
          item.user.id === userId
            ? { ...item, user: { ...item.user, isFollowing: true } }
            : item
        )
      );
    } finally {
      setFollowLoadingId(null);
    }
  };

  const handleUnfollow = async (userId: string) => {
    if (!token) return;
    setFollowLoadingId(userId);
    try {
      await fetch(`http://localhost:8080/feed/unfollow/${userId}`, {
        method: "DELETE",
        headers: {
          accept: "*/*",
          Authorization: `Bearer ${token}`,
        },
      });
      setFeed((prev) =>
        prev.map((item) =>
          item.user.id === userId
            ? { ...item, user: { ...item.user, isFollowing: false } }
            : item
        )
      );
    } finally {
      setFollowLoadingId(null);
    }
  };

  return (
    <div className="bg-gradient-to-b from-gray-50 to-white min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white border-b border-gray-200 flex items-center justify-between px-4 py-3 shadow-sm">
        <h1 className="text-xl font-bold tracking-tight text-gray-900">
          Travel Feed
        </h1>
        {token ? (
          <span className="text-xs text-gray-500">Welcome!</span>
        ) : (
          <Link
            href="/login"
            className="bg-blue-500 text-white px-4 py-1.5 rounded-full font-medium text-sm hover:bg-blue-600 transition"
          >
            Login
          </Link>
        )}
      </header>

      {/* Feed */}
      <main className="max-w-md mx-auto pt-6 pb-10 px-2">
        {loading && (
          <div className="flex justify-center items-center h-40">
            <span className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></span>
          </div>
        )}
        {error && (
          <div className="text-center text-red-500 mt-8">
            {error}
            {!token && (
              <div className="mt-4">
                <Link
                  href="/login"
                  className="bg-blue-500 text-white px-4 py-2 rounded-full font-medium text-sm hover:bg-blue-600 transition"
                >
                  Go to Login
                </Link>
              </div>
            )}
          </div>
        )}
        {!loading && !error && feed.length === 0 && (
          <div className="text-center text-gray-500 mt-8">No posts found.</div>
        )}
        <div className="flex flex-col gap-8 mt-4">
          {feed.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl shadow-md overflow-hidden border border-gray-100"
            >
              {/* User Info */}
              <div className="flex items-center gap-3 px-4 pt-4 pb-2">
                <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
                  {item.user.profile_pic_url ? (
                    <Image
                      src={item.user.profile_pic_url}
                      alt={item.user.name}
                      width={40}
                      height={40}
                      className="object-cover"
                    />
                  ) : (
                    <span className="text-gray-400 text-lg font-bold">
                      {item.user.name?.[0] || "?"}
                    </span>
                  )}
                </div>
                <span className="font-semibold text-gray-900">
                  <Link href={`/profile/${item.user.id}`} className="hover:underline">
                    {item.user.name}
                  </Link>
                </span>
                {/* Follow/Unfollow Button */}
                {item.user.id !== localStorage.getItem("userId") &&
                  (item.user.isFollowing ? (
                    <button
                      className="ml-auto bg-gray-200 text-gray-700 px-3 py-1 rounded-full text-xs font-semibold hover:bg-gray-300 transition"
                      onClick={() => handleUnfollow(item.user.id)}
                      disabled={followLoadingId === item.user.id}
                    >
                      {followLoadingId === item.user.id ? "..." : "Following"}
                    </button>
                  ) : (
                    <button
                      className="ml-auto bg-blue-500 text-white px-3 py-1 rounded-full text-xs font-semibold hover:bg-blue-600 transition"
                      onClick={() => handleFollow(item.user.id)}
                      disabled={followLoadingId === item.user.id}
                    >
                      {followLoadingId === item.user.id ? "..." : "Follow"}
                    </button>
                  ))}
              </div>
              {/* Media */}
              <div className="w-full bg-black">
                {item.type === "ANIMATION" ? (
                  <video
                    src={item.video_url}
                    controls
                    className="w-full aspect-video bg-black"
                  />
                ) : (
                  <img
                    src={item.url}
                    alt={item.caption}
                    className="w-full object-cover aspect-square"
                  />
                )}
              </div>
              {/* Caption & Stats */}
              <div className="px-4 py-3">
                {item.type === "ANIMATION" ? (
                  <div className="font-semibold mb-1">{item.title}</div>
                ) : (
                  <div className="font-semibold mb-1">{item.caption}</div>
                )}
                <div className="flex gap-6 text-sm text-gray-500 mt-2 items-center">
                  {/* Like Icon */}
                  <button
                    className={`flex items-center gap-1 focus:outline-none ${
                      item.isLiked
                        ? "text-red-500"
                        : "text-gray-400 hover:text-red-400"
                    }`}
                    onClick={() => handleLike(item)}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill={item.isLiked ? "currentColor" : "none"}
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      className="w-5 h-5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 21.364l-7.682-7.682a4.5 4.5 0 010-6.364z"
                      />
                    </svg>
                    <span>{item.likesCount}</span>
                  </button>
                  {/* Comment Icon */}
                  <button
                    className="flex items-center gap-1 text-gray-400 hover:text-blue-500 focus:outline-none"
                    onClick={() =>
                      openCommentsForId === item.id
                        ? setOpenCommentsForId(null)
                        : openComments(item.type, item.id)
                    }
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      className="w-5 h-5"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M8 10h.01M12 10h.01M16 10h.01M21 12c0 4.418-4.03 8-9 8a9.77 9.77 0 01-4-.8l-4 1 1-4A8.96 8.96 0 013 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                      />
                    </svg>
                    <span>{item.commentsCount}</span>
                  </button>
                </div>
              </div>
              {/* Inline Comments Section */}
              {openCommentsForId === item.id && (
                <div className="px-4 pb-4">
                  <div className="max-h-40 overflow-y-auto mb-2">
                    {commentLoading ? (
                      <div className="text-center text-gray-400">
                        Loading...
                      </div>
                    ) : (commentsMap[item.id]?.length ?? 0) === 0 ? (
                      <div className="text-center text-gray-400">
                        No comments yet.
                      </div>
                    ) : (
                      commentsMap[item.id].map((c) => (
                        <div key={c.id} className="mb-3 flex items-start gap-2">
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden">
                            {c.user.profile_pic_url ? (
                              <Image
                                src={c.user.profile_pic_url}
                                alt={c.user.name}
                                width={32}
                                height={32}
                                className="object-cover"
                              />
                            ) : (
                              <span className="text-gray-400 text-base font-bold">
                                {c.user.name?.[0] || "?"}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-sm">
                              <Link href={`/profile/${c.user.id}`} className="hover:underline">
                                {c.user.name}
                              </Link>
                            </div>
                            <div className="text-gray-700 text-sm">
                              {c.text}
                            </div>
                            <div className="text-xs text-gray-400">
                              {new Date(c.created_at).toLocaleString()}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  {token && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        className="border border-gray-300 rounded-lg p-2 flex-1 focus:outline-none focus:ring-2 focus:ring-blue-400"
                        placeholder="Add a comment..."
                        disabled={commentLoading}
                      />
                      <button
                        onClick={() => postComment(item.type, item.id)}
                        className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg font-semibold transition"
                        disabled={commentLoading || !commentText.trim()}
                      >
                        Post
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default FeedPage;
