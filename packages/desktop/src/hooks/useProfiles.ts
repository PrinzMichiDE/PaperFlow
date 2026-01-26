import { useState, useEffect } from "react";
import { api } from "../lib/api";
import type { Profile, ProfileConfig } from "../types";

export function useProfiles() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfiles = async () => {
    try {
      setLoading(true);
      const data = await api.getProfiles();
      setProfiles(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profiles");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const saveProfile = async (profile: ProfileConfig) => {
    try {
      await api.saveProfile(profile);
      await loadProfiles();
    } catch (err) {
      throw err;
    }
  };

  const deleteProfile = async (id: string) => {
    try {
      await api.deleteProfile(id);
      await loadProfiles();
    } catch (err) {
      throw err;
    }
  };

  return {
    profiles,
    loading,
    error,
    saveProfile,
    deleteProfile,
    reload: loadProfiles,
  };
}
