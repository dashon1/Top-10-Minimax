import React, { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useNotification } from '../contexts/NotificationContext'
import { supabase, callEdgeFunction } from '../lib/supabase'
import type { VideoProject } from '../types/database'
import {
  Zap,
  Calendar,
  Activity,
  BarChart3,
  Loader2,
  RefreshCw,
  Sparkles,
  Settings as SettingsIcon,
  Save
} from 'lucide-react'

interface AutomationSettings {
  auto_generate_enabled: boolean
  auto_generate_time: string
  daily_limit: number
  batch_size: number
}

interface ApiUsage {
  openrouter: { calls: number; tokens: number }
  json2video: { calls: number; tokens: number }
  elevenlabs: { calls: number; tokens: number }
}

export function AutomationPage() {
  const { user } = useAuth()
  const { addNotification } = useNotification()
  const [settings, setSettings] = useState<AutomationSettings>({
    auto_generate_enabled: false,
    auto_generate_time: '09:00',
    daily_limit: 10,
    batch_size: 5,
  })
  const [projects, setProjects] = useState<VideoProject[]>([])
  const [selectedProjects, setSelectedProjects] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [apiUsage, setApiUsage] = useState<ApiUsage>({
    openrouter: { calls: 0, tokens: 0 },
    json2video: { calls: 0, tokens: 0 },
    elevenlabs: { calls: 0, tokens: 0 },
  })
  const [automationLogs, setAutomationLogs] = useState<{ id: string; action: string; timestamp: string; status: string }[]>([])
  const [nextRun, setNextRun] = useState<string | null>(null)

  useEffect(() => {
    if (user) loadData()
  }, [user])

  async function loadData() {
    setLoading(true)
    try {
      // Load pending projects
      const { data: projectsData } = await supabase
        .from('video_projects')
        .select('*')
        .in('creation_status', ['pending', 'script_ready'])
        .order('created_at', { ascending: false })

      setProjects(projectsData || [])

      // Load automation schedule
      const { data: scheduleData } = await supabase
        .from('automation_schedules')
        .select('*')
        .eq('user_id', user?.id)
        .eq('schedule_type', 'daily_ideas')
        .maybeSingle()

      if (scheduleData) {
        setSettings({
          auto_generate_enabled: scheduleData.enabled,
          auto_generate_time: scheduleData.schedule_time?.slice(0, 5) || '09:00',
          daily_limit: scheduleData.daily_limit || 10,
          batch_size: scheduleData.batch_size || 5,
        })
        setNextRun(scheduleData.next_run_at)
      }

      // Load real API usage from edge function
      try {
        const usageResponse = await callEdgeFunction<{ data: ApiUsage }>('get-api-usage', {
          user_id: user?.id,
          days: 1,
        })
        if (usageResponse.data) {
          setApiUsage(usageResponse.data)
        }
      } catch {
        // Keep defaults if API usage fetch fails
      }

      // Load automation logs from workflow_runs
      const { data: logsData } = await supabase
        .from('workflow_runs')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(20)

      if (logsData) {
        setAutomationLogs(logsData.map(log => ({
          id: log.id,
          action: log.step,
          timestamp: log.started_at,
          status: log.status,
        })))
      }
    } catch (err) {
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleSaveSettings() {
    if (!user) return
    setSaving(true)
    try {
      await callEdgeFunction('save-automation-schedule', {
        user_id: user.id,
        enabled: settings.auto_generate_enabled,
        schedule_time: settings.auto_generate_time,
        daily_limit: settings.daily_limit,
        batch_size: settings.batch_size,
      })
      addNotification({
        type: 'success',
        title: 'Settings Saved',
        message: settings.auto_generate_enabled
          ? `Scheduled for ${settings.auto_generate_time} daily`
          : 'Automation disabled',
      })
      await loadData()
    } catch (err) {
      addNotification({
        type: 'error',
        title: 'Save Failed',
        message: err instanceof Error ? err.message : 'Failed to save settings',
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleGenerateIdeas() {
    setGenerating(true)
    try {
      await callEdgeFunction('generate-video-ideas', {
        count: settings.daily_limit,
        niche: 'technology',
        user_id: user?.id,
      })
      
      // Track API usage
      await callEdgeFunction('track-api-usage', {
        service: 'openrouter',
        endpoint: 'chat/completions',
        tokens_used: settings.daily_limit * 50,
        user_id: user?.id,
      })

      addNotification({
        type: 'success',
        title: 'Ideas Generated',
        message: `Successfully generated ${settings.daily_limit} new video ideas`,
      })
      await loadData()
    } catch (err) {
      addNotification({
        type: 'error',
        title: 'Generation Failed',
        message: err instanceof Error ? err.message : 'Failed to generate ideas',
      })
    } finally {
      setGenerating(false)
    }
  }

  async function handleBatchProcess() {
    if (selectedProjects.length === 0) {
      addNotification({
        type: 'info',
        title: 'No Projects Selected',
        message: 'Select projects to process in batch',
      })
      return
    }

    setProcessing(true)
    try {
      // Process each project through workflow orchestrator
      for (const projectId of selectedProjects) {
        await callEdgeFunction('workflow-orchestrator', {
          projectId,
          action: 'start',
        })
      }

      addNotification({
        type: 'success',
        title: 'Batch Processing Started',
        message: `Processing ${selectedProjects.length} projects`,
      })
      setSelectedProjects([])
      await loadData()
    } catch (err) {
      addNotification({
        type: 'error',
        title: 'Batch Processing Failed',
        message: err instanceof Error ? err.message : 'Failed to start batch processing',
      })
    } finally {
      setProcessing(false)
    }
  }

  function toggleProjectSelection(id: string) {
    setSelectedProjects(prev =>
      prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]
    )
  }

  function selectAll() {
    if (selectedProjects.length === projects.length) {
      setSelectedProjects([])
    } else {
      setSelectedProjects(projects.map(p => p.id))
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Automation</h1>
          <p className="text-gray-400 mt-1">Schedule and manage automated workflows</p>
        </div>
        <button
          onClick={loadData}
          className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={handleGenerateIdeas}
          disabled={generating}
          className="flex items-center gap-4 p-4 bg-gradient-to-br from-purple-500/20 to-purple-600/10 border border-purple-500/30 rounded-xl hover:border-purple-500/50 transition-colors disabled:opacity-50"
        >
          {generating ? (
            <Loader2 className="w-10 h-10 text-purple-400 animate-spin" />
          ) : (
            <Sparkles className="w-10 h-10 text-purple-400" />
          )}
          <div className="text-left">
            <p className="font-semibold text-white">Generate Ideas</p>
            <p className="text-sm text-gray-400">AI-powered topic generation</p>
          </div>
        </button>

        <button
          onClick={handleBatchProcess}
          disabled={processing || selectedProjects.length === 0}
          className="flex items-center gap-4 p-4 bg-gradient-to-br from-green-500/20 to-green-600/10 border border-green-500/30 rounded-xl hover:border-green-500/50 transition-colors disabled:opacity-50"
        >
          {processing ? (
            <Loader2 className="w-10 h-10 text-green-400 animate-spin" />
          ) : (
            <Zap className="w-10 h-10 text-green-400" />
          )}
          <div className="text-left">
            <p className="font-semibold text-white">Batch Process</p>
            <p className="text-sm text-gray-400">
              {selectedProjects.length > 0 ? `${selectedProjects.length} selected` : 'Select projects below'}
            </p>
          </div>
        </button>

        <div className="flex items-center gap-4 p-4 bg-gradient-to-br from-orange-500/20 to-orange-600/10 border border-orange-500/30 rounded-xl">
          <Calendar className="w-10 h-10 text-orange-400" />
          <div className="text-left">
            <p className="font-semibold text-white">Next Scheduled</p>
            <p className="text-sm text-gray-400">
              {settings.auto_generate_enabled && nextRun
                ? new Date(nextRun).toLocaleString()
                : settings.auto_generate_enabled
                ? `Daily at ${settings.auto_generate_time}`
                : 'Not scheduled'}
            </p>
          </div>
        </div>
      </div>

      {/* Automation Settings */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <SettingsIcon className="w-5 h-5 text-orange-500" />
            <h2 className="font-semibold text-white">Automation Settings</h2>
          </div>
          <button
            onClick={handleSaveSettings}
            disabled={saving}
            className="flex items-center gap-2 px-3 py-1.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-lg text-sm transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save
          </button>
        </div>
        <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="flex items-center justify-between p-3 bg-gray-700/50 rounded-lg">
            <div>
              <p className="text-sm text-gray-400">Auto-Generate</p>
              <p className="font-medium text-white">Daily Ideas</p>
            </div>
            <button
              onClick={() => setSettings(s => ({ ...s, auto_generate_enabled: !s.auto_generate_enabled }))}
              className={`relative w-12 h-6 rounded-full transition-colors ${settings.auto_generate_enabled ? 'bg-green-500' : 'bg-gray-600'}`}
            >
              <span className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${settings.auto_generate_enabled ? 'left-7' : 'left-1'}`} />
            </button>
          </div>

          <div className="p-3 bg-gray-700/50 rounded-lg">
            <label className="text-sm text-gray-400">Schedule Time</label>
            <input
              type="time"
              value={settings.auto_generate_time}
              onChange={(e) => setSettings(s => ({ ...s, auto_generate_time: e.target.value }))}
              className="w-full mt-1 bg-transparent text-white focus:outline-none"
            />
          </div>

          <div className="p-3 bg-gray-700/50 rounded-lg">
            <label className="text-sm text-gray-400">Daily Limit</label>
            <input
              type="number"
              value={settings.daily_limit}
              onChange={(e) => setSettings(s => ({ ...s, daily_limit: parseInt(e.target.value) || 10 }))}
              className="w-full mt-1 bg-transparent text-white focus:outline-none"
              min={1}
              max={50}
            />
          </div>

          <div className="p-3 bg-gray-700/50 rounded-lg">
            <label className="text-sm text-gray-400">Batch Size</label>
            <input
              type="number"
              value={settings.batch_size}
              onChange={(e) => setSettings(s => ({ ...s, batch_size: parseInt(e.target.value) || 5 }))}
              className="w-full mt-1 bg-transparent text-white focus:outline-none"
              min={1}
              max={20}
            />
          </div>
        </div>
      </div>

      {/* API Usage */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-orange-500" />
          <h2 className="font-semibold text-white">API Usage Today</h2>
        </div>
        <div className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 bg-gray-700/50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400">OpenRouter</span>
              <span className="text-white font-medium">{apiUsage.openrouter.calls} calls</span>
            </div>
            <div className="h-2 bg-gray-600 rounded-full overflow-hidden">
              <div className="h-full bg-blue-500 transition-all" style={{ width: `${Math.min(apiUsage.openrouter.calls, 100)}%` }} />
            </div>
            <p className="text-xs text-gray-500 mt-1">{apiUsage.openrouter.tokens} tokens used</p>
          </div>

          <div className="p-4 bg-gray-700/50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400">JSON2Video</span>
              <span className="text-white font-medium">{apiUsage.json2video.calls} renders</span>
            </div>
            <div className="h-2 bg-gray-600 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 transition-all" style={{ width: `${Math.min(apiUsage.json2video.calls * 2, 100)}%` }} />
            </div>
          </div>

          <div className="p-4 bg-gray-700/50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-gray-400">ElevenLabs</span>
              <span className="text-white font-medium">{apiUsage.elevenlabs.calls} voices</span>
            </div>
            <div className="h-2 bg-gray-600 rounded-full overflow-hidden">
              <div className="h-full bg-purple-500 transition-all" style={{ width: `${Math.min(apiUsage.elevenlabs.calls * 3, 100)}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* Batch Selection */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="w-5 h-5 text-orange-500" />
            <h2 className="font-semibold text-white">Select Projects for Batch Processing</h2>
          </div>
          <button
            onClick={selectAll}
            className="text-sm text-orange-400 hover:text-orange-300"
          >
            {selectedProjects.length === projects.length && projects.length > 0 ? 'Deselect All' : 'Select All'}
          </button>
        </div>
        <div className="divide-y divide-gray-700 max-h-64 overflow-y-auto">
          {projects.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              No pending projects available for batch processing
            </div>
          ) : (
            projects.map((project) => (
              <label
                key={project.id}
                className="flex items-center gap-4 p-4 hover:bg-gray-750 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selectedProjects.includes(project.id)}
                  onChange={() => toggleProjectSelection(project.id)}
                  className="w-4 h-4 rounded border-gray-600 text-orange-500 focus:ring-orange-500 focus:ring-offset-gray-800"
                />
                <div className="flex-1">
                  <p className="text-white">{project.subject}</p>
                  <p className="text-sm text-gray-400">{project.creation_status}</p>
                </div>
              </label>
            ))
          )}
        </div>
      </div>

      {/* Automation Logs */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700 flex items-center gap-2">
          <Activity className="w-5 h-5 text-orange-500" />
          <h2 className="font-semibold text-white">Automation Logs</h2>
        </div>
        <div className="divide-y divide-gray-700 max-h-64 overflow-y-auto">
          {automationLogs.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              No automation logs yet
            </div>
          ) : (
            automationLogs.map((log) => (
              <div key={log.id} className="p-4 flex items-center gap-4">
                <div className={`w-2 h-2 rounded-full ${
                  log.status === 'completed' ? 'bg-green-400' :
                  log.status === 'running' ? 'bg-blue-400 animate-pulse' :
                  log.status === 'failed' ? 'bg-red-400' : 'bg-gray-400'
                }`} />
                <div className="flex-1">
                  <p className="text-sm text-white">{log.action}</p>
                </div>
                <span className={`px-2 py-1 text-xs rounded-full ${
                  log.status === 'completed' ? 'bg-green-500/20 text-green-400' :
                  log.status === 'running' ? 'bg-blue-500/20 text-blue-400' :
                  log.status === 'failed' ? 'bg-red-500/20 text-red-400' :
                  'bg-gray-500/20 text-gray-400'
                }`}>
                  {log.status}
                </span>
                <span className="text-xs text-gray-500">
                  {new Date(log.timestamp).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
