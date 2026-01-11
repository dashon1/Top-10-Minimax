export interface VideoProject {
  id: string
  user_id?: string
  subject: string
  creation_status: 'pending' | 'generating' | 'script_ready' | 'rendering' | 'completed' | 'failed'
  posting_status: 'not_posted' | 'uploading' | 'posted' | 'failed'
  video_url?: string
  thumbnail_url?: string
  created_at: string
  updated_at: string
}

export interface VideoScript {
  id: string
  project_id: string
  intro_text?: string
  outro_text?: string
  rankings?: RankingItem[]
  voice_settings?: VoiceSettings
  created_at: string
}

export interface RankingItem {
  rank: number
  title: string
  description: string
  image_prompt?: string
  image_url?: string
}

export interface VoiceSettings {
  voice_id: string
  model_id: string
  stability: number
  similarity_boost: number
}

export interface WorkflowRun {
  id: string
  project_id: string
  step: string
  status: 'pending' | 'running' | 'completed' | 'failed'
  message?: string
  started_at: string
  completed_at?: string
}

export interface VideoRender {
  id: string
  project_id: string
  render_id?: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  video_url?: string
  error_message?: string
  created_at: string
  updated_at: string
}

export interface UserSettings {
  id: string
  user_id: string
  openrouter_api_key?: string
  json2video_api_key?: string
  elevenlabs_api_key?: string
  google_sheets_api_key?: string
  preferred_voice_id?: string
  preferred_image_model?: string
  youtube_channel_id?: string
  created_at: string
  updated_at: string
}

export interface Database {
  public: {
    Tables: {
      video_projects: {
        Row: VideoProject
        Insert: Omit<VideoProject, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<VideoProject>
      }
      video_scripts: {
        Row: VideoScript
        Insert: Omit<VideoScript, 'id' | 'created_at'>
        Update: Partial<VideoScript>
      }
      workflow_runs: {
        Row: WorkflowRun
        Insert: Omit<WorkflowRun, 'id'>
        Update: Partial<WorkflowRun>
      }
      video_renders: {
        Row: VideoRender
        Insert: Omit<VideoRender, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<VideoRender>
      }
      user_settings: {
        Row: UserSettings
        Insert: Omit<UserSettings, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<UserSettings>
      }
    }
  }
}
