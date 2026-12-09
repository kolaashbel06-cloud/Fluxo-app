import { create } from 'zustand';

export interface Video {
  id: string;
  video_url: string;
  caption: string;
  music_name: string;
  likes_count: number;
  profiles: { 
    display_name: string; 
    username: string; 
    avatar_url: string; 
  };
}

interface AppState {
  videos: Video[];
  likedVideoIds: string[];
  setVideos: (videos: Video[]) => void;
  setLikedVideoIds: (ids: string[]) => void;
  toggleLikeLocal: (id: string) => void;
}

export const useStore = create<AppState>((set) => ({
  videos: [],
  likedVideoIds: [],
  setVideos: (videos) => set({ videos }),
  setLikedVideoIds: (ids) => set({ likedVideoIds: ids }),
  toggleLikeLocal: (id) => set((state) => {
    const isLiked = state.likedVideoIds.includes(id);
    return {
      likedVideoIds: isLiked 
        ? state.likedVideoIds.filter(v => v !== id)
        : [...state.likedVideoIds, id]
    };
  }),
}));
