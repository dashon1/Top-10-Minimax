import React, { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import type { UserSettings } from '../types/database'
import {
  Save,
  Loader2,
  Key,
  Mic,
  Image,
  Youtube,
  CheckCircle,
  AlertCircle
} from 'lucide-react'

export function SettingsPage() {
  const { user } = useAuth()
  const [settings, setSettings] = useState<Partial<UserSettings>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    loadSettings()
  }, [user])

  async function loadSettings() {
    if (!user) return
    setLoading(true)
    try {
      const { data } = await supabase
        .from('user_settings')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle()

      setSettings(data || {})
    } catch (err) {
      console.error('Error loading settings:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSave() {
    if (!user) return
    setSaving(true)
    setMessage(null)
    try {
      const payload = {
        user_id: user.id,
        ...settings,
      }

      if (settings.id) {
        const { error } = await supabase
          .from('user_settings')
          .update(payload)
          .eq('id', settings.id)
        if (error) throw error
      } else {
        const { error } = await supabase
          .from('user_settings')
          .insert(payload)
        if (error) throw error
      }

      setMessage({ type: 'success', text: 'Settings saved successfully!' })
      await loadSettings()
    } catch (err) {
      console.error('Error saving settings:', err)
      setMessage({ type: 'error', text: 'Failed to save settings' })
    } finally {
      setSaving(false)
    }
  }

  const updateField = (field: keyof UserSettings, value: string) => {
    setSettings(prev => ({ ...prev, [field]: value }))
    setMessage(null)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-gray-400 mt-1">Configure your API keys and preferences</p>
      </div>

      {message && (
        <div className={`flex items-center gap-2 p-4 rounded-lg ${
          message.type === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'
        }`}>
          {message.type === 'success' ? <CheckCircle className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
          {message.text}
        </div>
      )}

      {/* API Keys */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700 flex items-center gap-2">
          <Key className="w-5 h-5 text-orange-500" />
          <h2 className="font-semibold text-white">API Keys</h2>
        </div>
        <div className="p-4 space-y-4">
          <InputField
            label="OpenRouter API Key"
            value={settings.openrouter_api_key || ''}
            onChange={(v) => updateField('openrouter_api_key', v)}
            placeholder="sk-or-..."
            type="password"
          />
          <InputField
            label="JSON2Video API Key"
            value={settings.json2video_api_key || ''}
            onChange={(v) => updateField('json2video_api_key', v)}
            placeholder="Your JSON2Video API key"
            type="password"
          />
          <InputField
            label="ElevenLabs API Key"
            value={settings.elevenlabs_api_key || ''}
            onChange={(v) => updateField('elevenlabs_api_key', v)}
            placeholder="Your ElevenLabs API key"
            type="password"
          />
          <InputField
            label="Google Sheets API Key"
            value={settings.google_sheets_api_key || ''}
            onChange={(v) => updateField('google_sheets_api_key', v)}
            placeholder="Your Google Sheets API key"
            type="password"
          />
        </div>
      </div>

      {/* Voice Settings */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700 flex items-center gap-2">
          <Mic className="w-5 h-5 text-orange-500" />
          <h2 className="font-semibold text-white">Voice Settings</h2>
        </div>
        <div className="p-4 space-y-4">
          <InputField
            label="Preferred Voice ID"
            value={settings.preferred_voice_id || ''}
            onChange={(v) => updateField('preferred_voice_id', v)}
            placeholder="ElevenLabs voice ID"
          />
          <p className="text-xs text-gray-500">
            Find voice IDs in your ElevenLabs dashboard. Popular options: Rachel, Adam, Antoni
          </p>
        </div>
      </div>

      {/* Image Settings */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700 flex items-center gap-2">
          <Image className="w-5 h-5 text-orange-500" />
          <h2 className="font-semibold text-white">Image Generation</h2>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Preferred Image Model</label>
            <select
              value={settings.preferred_image_model || 'flux-schnell'}
              onChange={(e) => updateField('preferred_image_model', e.target.value)}
              className="w-full bg-gray-700 border border-gray-600 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-orange-500"
            >
              <option value="flux-schnell">FLUX Schnell (Fast)</option>
              <option value="flux-dev">FLUX Dev (Quality)</option>
              <option value="stable-diffusion-xl">Stable Diffusion XL</option>
              <option value="dall-e-3">DALL-E 3</option>
            </select>
          </div>
        </div>
      </div>

      {/* YouTube Settings */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700 flex items-center gap-2">
          <Youtube className="w-5 h-5 text-orange-500" />
          <h2 className="font-semibold text-white">YouTube Channel</h2>
        </div>
        <div className="p-4 space-y-4">
          <InputField
            label="Channel ID"
            value={settings.youtube_channel_id || ''}
            onChange={(v) => updateField('youtube_channel_id', v)}
            placeholder="UC..."
          />
          <p className="text-xs text-gray-500">
            YouTube upload is currently in simulation mode. Full integration coming soon.
          </p>
        </div>
      </div>

      {/* Save Button */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full flex items-center justify-center gap-2 py-3 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-lg font-semibold transition-colors"
      >
        {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Save className="w-5 h-5" />}
        Save Settings
      </button>
    </div>
  )
}

function InputField({ label, value, onChange, placeholder, type = 'text' }: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder: string
  type?: string
}) {
  return (
    <div>
      <label className="block text-sm text-gray-400 mb-2">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-gray-700 border border-gray-600 rounded-lg py-2 px-3 text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
        placeholder={placeholder}
      />
    </div>
  )
}
