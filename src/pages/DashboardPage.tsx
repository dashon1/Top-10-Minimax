import React, { useEffect, useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase, callEdgeFunction } from '../lib/supabase'
import type { VideoProject, WorkflowRun, VideoRender } from '../types/database'
import {
  Play,
  Video,
  CheckCircle,
  Clock,
  AlertCircle,
  Sparkles,
  TrendingUp,
  Loader2,
  RefreshCw,
  ExternalLink,
  Download
} from 'lucide-react'

export function DashboardPage() {
  const { user } = useAuth()
  const [projects, setProjects] = useState<VideoProject[]>([])
  const [recentRuns, setRecentRuns] = useState<WorkflowRun[]>([])
  const [videoRenders, setVideoRenders] = useState<VideoRender[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    loadData()
  }, [user])

  async function loadData() {
    setLoading(true)
    try {
      const { data: projectsData } = await supabase
        .from('video_projects')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10)

      const { data: runsData } = await supabase
        .from('workflow_runs')
        .select('*')
        .order('started_at', { ascending: false })
        .limit(5)

      const { data: rendersData } = await supabase
        .from('video_renders')
        .select(`
          *,
          video_projects!inner(subject)
        `)
        .eq('status', 'completed')
        .not('video_url', 'is', null)
        .order('updated_at', { ascending: false })
        .limit(5)

      setProjects(projectsData || [])
      setRecentRuns(runsData || [])
      setVideoRenders(rendersData || [])
    } catch (err) {
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleGenerateIdeas() {
    setGenerating(true)
    try {
      await callEdgeFunction('generate-video-ideas', {
        count: 10,
        niche: 'technology'
      })
      await loadData()
    } catch (err) {
      console.error('Error generating ideas:', err)
    } finally {
      setGenerating(false)
    }
  }

  const stats = {
    total: projects.length,
    completed: projects.filter(p => p.creation_status === 'completed').length,
    inProgress: projects.filter(p => ['generating', 'rendering'].includes(p.creation_status)).length,
    posted: projects.filter(p => p.posting_status === 'posted').length,
  }

  const statusColors: Record<string, string> = {
    pending: 'text-gray-400 bg-gray-400/20',
    generating: 'text-blue-400 bg-blue-400/20',
    script_ready: 'text-purple-400 bg-purple-400/20',
    rendering: 'text-yellow-400 bg-yellow-400/20',
    completed: 'text-green-400 bg-green-400/20',
    failed: 'text-red-400 bg-red-400/20',
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500" />
      </div>
    )
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 mt-1">Overview of your video automation workflow</p>
        </div>
        <div className="flex gap-3">
          <button
            onClick={loadData}
            className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            onClick={handleGenerateIdeas}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-lg transition-colors"
          >
            {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Generate Ideas
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Video} label="Total Projects" value={stats.total} color="text-blue-400" />
        <StatCard icon={Clock} label="In Progress" value={stats.inProgress} color="text-yellow-400" />
        <StatCard icon={CheckCircle} label="Completed" value={stats.completed} color="text-green-400" />
        <StatCard icon={TrendingUp} label="Posted" value={stats.posted} color="text-purple-400" />
      </div>

      {/* Recent Completed Videos */}
      {videoRenders.length > 0 && (
        <div className="bg-gray-800 rounded-xl border border-gray-700">
          <div className="p-4 border-b border-gray-700">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-white">Recent Completed Videos</h2>
              <div className="flex items-center gap-2 text-green-400 text-sm">
                <CheckCircle className="w-4 h-4" />
                Ready to Download
              </div>
            </div>
          </div>
          <div className="divide-y divide-gray-700">
            {videoRenders.map((render) => (
              <div key={render.id} className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-white truncate">
                      {(render as any).video_projects?.subject || 'Video Project'}
                    </h3>
                    <p className="text-sm text-gray-400">
                      Completed: {new Date(render.updated_at).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    <span className="px-3 py-1 rounded-full text-xs font-medium bg-green-500/20 text-green-400">
                      100% Complete
                    </span>
                  </div>
                </div>
                
                {/* Video URL Display */}
                {render.video_url && (
                  <div className="space-y-3">
                    <div className="p-3 bg-green-500/10 border border-green-500/30 rounded-lg">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-green-400">Video URL</span>
                        <span className="text-xs text-green-400/80">Ready for Download</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 text-xs text-green-300 bg-gray-900/50 p-2 rounded border overflow-x-auto">
                          {render.video_url}
                        </code>
                        <button
                          onClick={() => navigator.clipboard.writeText(render.video_url!)}
                          className="flex-shrink-0 p-2 text-green-400 hover:bg-green-500/20 rounded transition-colors"
                          title="Copy URL"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    
                    {/* Action Buttons */}
                    <div className="flex gap-3">
                      <a
                        href={render.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors font-medium"
                      >
                        <Download className="w-4 h-4" />
                        Download Video
                      </a>
                      <button
                        onClick={() => navigator.clipboard.writeText(render.video_url!)}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                        Copy URL
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Projects */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700">
          <h2 className="font-semibold text-white">Recent Projects</h2>
        </div>
        <div className="divide-y divide-gray-700">
          {projects.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <Video className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No projects yet. Generate some ideas to get started!</p>
            </div>
          ) : (
            projects.slice(0, 5).map((project) => (
              <div key={project.id} className="p-4 flex items-center justify-between hover:bg-gray-750">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-white truncate">{project.subject}</h3>
                  <p className="text-sm text-gray-400">
                    {new Date(project.created_at).toLocaleDateString()}
                  </p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[project.creation_status]}`}>
                  {project.creation_status.replace('_', ' ')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700">
          <h2 className="font-semibold text-white">Recent Activity</h2>
        </div>
        <div className="divide-y divide-gray-700">
          {recentRuns.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              <Play className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No workflow runs yet</p>
            </div>
          ) : (
            recentRuns.map((run) => (
              <div key={run.id} className="p-4 flex items-center gap-4">
                <div className={`w-2 h-2 rounded-full ${
                  run.status === 'completed' ? 'bg-green-400' :
                  run.status === 'running' ? 'bg-yellow-400 animate-pulse' :
                  run.status === 'failed' ? 'bg-red-400' : 'bg-gray-400'
                }`} />
                <div className="flex-1">
                  <p className="text-sm text-white">{run.step}</p>
                  <p className="text-xs text-gray-400">{run.message || 'No message'}</p>
                </div>
                <span className="text-xs text-gray-500">
                  {new Date(run.started_at).toLocaleTimeString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, color }: {
  icon: React.ElementType
  label: string
  value: number
  color: string
}) {
  return (
    <div className="bg-gray-800 rounded-xl border border-gray-700 p-4">
      <div className="flex items-center gap-3">
        <div className={`p-2 rounded-lg bg-gray-700 ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
        <div>
          <p className="text-2xl font-bold text-white">{value}</p>
          <p className="text-sm text-gray-400">{label}</p>
        </div>
      </div>
    </div>
  )
}
