"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link, { useRouter, useParams } from "next/navigation";

type HomeLocation = {
  id: string;
  continent: string;
  country: string;
  state: string;
  city: string;
  area: string;
  lat: number;
  lng: number;
};

type Photo = {
  id: string;
  url: string;
};

type Profile = {
  id: string;
  name: string;
  profilePic: string | null;
  bio: string;
  email: string;
  homeLocation: HomeLocation;
  posts: number;
  followers: number;
  following: number;
  totalDistanceKm: number;
  daysSpentTraveling: number;
  photos: Photo[];
  isFollowing?: boolean;
};

const ProfilePage = () => {
  const params = useParams();
  const router = useRouter();
  const userId = params?.userId as string | undefined;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [followLoading, setFollowLoading] = useState(false);

  const loggedInUserId = typeof window !== "undefined" ? localStorage.getItem("userId") : null;
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  useEffect(() => {
    if (!userId || !token) {
      setError("User not found or not logged in.");
      setLoading(false);
      return;
    }
    const fetchProfile = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `http://localhost:8080/feed/user/${userId}`,
          {
            headers: {
              accept: "*/*",
              Authorization: `Bearer ${token}`,
            },
          }
        );
        const data = await res.json();
        if (res.ok) {
          setProfile(data);
        } else {
          setError(data.message || "Failed to fetch profile");
        }
      } catch {
        setError("Network error");
      }
      setLoading(false);
    };
    fetchProfile();
  }, [userId, token]);

  const handleFollow = async () => {
    if (!token || !profile) return;
    setFollowLoading(true);
    try {
      await fetch("http://localhost:8080/feed/follow", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          accept: "*/*",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ followingId: profile.id }),
      });
      setProfile({ ...profile, isFollowing: true });
    } finally {
      setFollowLoading(false);
    }
  };

  const handleUnfollow = async () => {
    if (!token || !profile) return;
    setFollowLoading(true);
    try {
      await fetch(`http://localhost:8080/feed/unfollow/${profile.id}`, {
        method: "DELETE",
        headers: {
          accept: "*/*",
          Authorization: `Bearer ${token}`,
        },
      });
      setProfile({ ...profile, isFollowing: false });
    } finally {
      setFollowLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <span className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-blue-500"></span>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex min-h-screen items-center justify-center text-red-500">
        {error || "Profile not found."}
      </div>
    );
  }

  return (
  <div className="max-w-md mx-auto min-h-screen bg-white pb-8">
    {/* Header background */}
    <div className="relative">
      <div className="h-44 bg-gradient-to-b from-[#D0F5E4] to-[#F0FFF5] rounded-b-3xl"></div>
      {/* Back button */}
      <button
        className="absolute left-4 top-7 text-gray-500 hover:text-gray-700 z-10"
        onClick={() => router.back()}
      >
        <svg width={28} height={28} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      {/* Avatar */}
      <div className="absolute left-1/2 -translate-x-1/2 top-24 z-10">
        <div className="w-24 h-24 rounded-full bg-gray-200 flex items-center justify-center overflow-hidden border-4 border-white shadow-lg">
          {profile.profilePic ? (
            <Image
              src={profile.profilePic}
              alt={profile.name}
              width={96}
              height={96}
              className="object-cover"
            />
          ) : (
            <span className="text-4xl text-gray-400 font-bold">
              {profile.name[0]}
            </span>
          )}
        </div>
      </div>
    </div>

    {/* Card with stats, name, bio, buttons */}
    <div className="mt-20 flex flex-col items-center px-4">
      {/* Stats */}
      <div className="flex gap-8 mb-2">
        <div className="flex flex-col items-center">
          <span className="font-bold text-lg">{profile.posts.toString().padStart(2, "0")}</span>
          <span className="text-xs text-gray-500">Posts</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="font-bold text-lg">{profile.followers.toLocaleString()}</span>
          <span className="text-xs text-gray-500">Followers</span>
        </div>
        <div className="flex flex-col items-center">
          <span className="font-bold text-lg">{profile.following.toLocaleString()}</span>
          <span className="text-xs text-gray-500">Following</span>
        </div>
      </div>
      {/* Name and bio */}
      <div className="font-semibold text-xl mt-1">{profile.name}</div>
      <div className="text-gray-500 text-sm text-center mt-1">{profile.bio}</div>

      {/* Buttons */}
      {profile.id !== loggedInUserId && (
        <div className="grid grid-cols-2 gap-3 mt-4 w-full max-w-xs">

          {profile.isFollowing ? (
            <button
              className="bg-green-600 text-white py-2 text-sm w-full rounded-full font-semibold text-sm shadow hover:bg-green-700 transition"
              onClick={handleUnfollow}
              disabled={followLoading}
            >
              {followLoading ? "..." : "Following"}
            </button>
          ) : (
            <button
              className="bg-green-600 text-white py-2 text-sm w-full rounded-full font-semibold text-sm shadow hover:bg-green-700 transition"
              onClick={handleFollow}
              disabled={followLoading}
            >
              {followLoading ? "..." : "Follow"}
            </button>
          )}
          <button
            className="bg-white border border-green-600 text-green-600 py-2 text-sm w-full rounded-full font-semibold text-sm shadow hover:bg-green-50 transition"
            disabled
          >
            Send Message
          </button>
        </div>
      )}
    </div>

    {/* Travel Stats */}
    <div className="flex gap-3 justify-center mt-6 mb-6 px-4">
      <div className="flex-1 bg-[#FFF4CC] rounded-xl py-4 flex flex-col items-center shadow">
        <span className="font-bold text-lg">{profile.totalDistanceKm}KM</span>
        <span className="text-xs text-gray-600">Total Distance Traveled</span>
      </div>
      <div className="flex-1 bg-[#FFF4CC] rounded-xl py-4 flex flex-col items-center shadow">
        <span className="font-bold text-lg">{profile.daysSpentTraveling}</span>
        <span className="text-xs text-gray-600">Days Spent Traveling</span>
      </div>
    </div>

    {/* Section Title */}
    <div className="mt-6 px-4">
      <h3 className="text-base font-semibold mb-3 text-gray-700 text-center border-b border-gray-200 pb-2">
        All Published Recaps & Photos
      </h3>
      <div className="grid grid-cols-3 gap-3">
        {profile.photos.map((photo) => (
          <div
            key={photo.id}
           className="aspect-square bg-gray-100 rounded-xl overflow-hidden p-1"
          >
            <Image
              src={photo.url}
              alt="User photo"
              width={300}
              height={300}
              className="object-cover w-full h-full rounded-lg"
            />
          </div>
        ))}
      </div>
    </div>
  </div>
);
};

export default ProfilePage;