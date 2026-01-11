import React, { useEffect, useState } from 'react'
import { supabase, callEdgeFunction } from '../lib/supabase'
import type { VideoProject } from '../types/database'
import {
  Plus,
  Play,
  Trash2,
  Edit2,
  Video,
  Upload,
  Loader2,
  CheckCircle,
  Clock,
  AlertCircle,
  X,
  ExternalLink
} from 'lucide-react'

export function ProjectsPage() {
  const [projects, setProjects] = useState<VideoProject[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedProject, setSelectedProject] = useState<VideoProject | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [newSubject, setNewSubject] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  useEffect(() => {
    loadProjects()

    // Real-time subscription
    const channel = supabase
      .channel('projects-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'video_projects' }, () => {
        loadProjects()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  async function loadProjects() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('video_projects')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      setProjects(data || [])
    } catch (err) {
      console.error('Error loading projects:', err)
    } finally {
      setLoading(false)
    }
  }

  async function handleCreateProject() {
    if (!newSubject.trim()) return
    setActionLoading('create')
    try {
      const { error } = await supabase
        .from('video_projects')
        .insert({ subject: newSubject, creation_status: 'pending', posting_status: 'not_posted' })

      if (error) throw error
      setNewSubject('')
      setShowModal(false)
      await loadProjects()
    } catch (err) {
      console.error('Error creating project:', err)
    } finally {
      setActionLoading(null)
    }
  }

  async function handleStartWorkflow(project: VideoProject) {
    setActionLoading(project.id)
    try {
      await callEdgeFunction('workflow-orchestrator', {
        projectId: project.id,
        action: 'start'
      })
      await loadProjects()
    } catch (err) {
      console.error('Error starting workflow:', err)
    } finally {
      setActionLoading(null)
    }
  }

  async function handleDeleteProject(id: string) {
    if (!confirm('Are you sure you want to delete this project?')) return
    setActionLoading(id)
    try {
      const { error } = await supabase.from('video_projects').delete().eq('id', id)
      if (error) throw error
      await loadProjects()
    } catch (err) {
      console.error('Error deleting project:', err)
    } finally {
      setActionLoading(null)
    }
  }

  const statusConfig: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
    pending: { icon: Clock, color: 'text-gray-400', bg: 'bg-gray-400/20' },
    generating: { icon: Loader2, color: 'text-blue-400', bg: 'bg-blue-400/20' },
    script_ready: { icon: Edit2, color: 'text-purple-400', bg: 'bg-purple-400/20' },
    rendering: { icon: Video, color: 'text-yellow-400', bg: 'bg-yellow-400/20' },
    completed: { icon: CheckCircle, color: 'text-green-400', bg: 'bg-green-400/20' },
    failed: { icon: AlertCircle, color: 'text-red-400', bg: 'bg-red-400/20' },
  }

  const postingConfig: Record<string, { color: string; bg: string }> = {
    not_posted: { color: 'text-gray-400', bg: 'bg-gray-400/20' },
    uploading: { color: 'text-blue-400', bg: 'bg-blue-400/20' },
    posted: { color: 'text-green-400', bg: 'bg-green-400/20' },
    failed: { color: 'text-red-400', bg: 'bg-red-400/20' },
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Video Projects</h1>
          <p className="text-gray-400 mt-1">Manage your video projects and workflows</p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Project
        </button>
      </div>

      {/* Projects Table */}
      <div className="bg-gray-800 rounded-xl border border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-750">
              <tr className="border-b border-gray-700">
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Subject</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Creation Status</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Posting Status</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Video URL</th>
                <th className="text-left px-4 py-3 text-sm font-medium text-gray-400">Created</th>
                <th className="text-right px-4 py-3 text-sm font-medium text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-orange-500 mx-auto" />
                  </td>
                </tr>
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                    <Video className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No projects yet. Create one to get started!</p>
                  </td>
                </tr>
              ) : (
                projects.map((project) => {
                  const status = statusConfig[project.creation_status] || statusConfig.pending
                  const posting = postingConfig[project.posting_status] || postingConfig.not_posted
                  const StatusIcon = status.icon

                  return (
                    <tr key={project.id} className="hover:bg-gray-750">
                      <td className="px-4 py-3">
                        <div className="max-w-xs truncate font-medium text-white">
                          {project.subject}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${status.color} ${status.bg}`}>
                          <StatusIcon className={`w-3 h-3 ${project.creation_status === 'generating' || project.creation_status === 'rendering' ? 'animate-spin' : ''}`} />
                          {project.creation_status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${posting.color} ${posting.bg}`}>
                          {project.posting_status.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {project.video_url ? (
                          <a
                            href={project.video_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-orange-400 hover:text-orange-300 text-sm"
                          >
                            View <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-gray-500 text-sm">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-400">
                        {new Date(project.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          {project.creation_status === 'pending' && (
                            <button
                              onClick={() => handleStartWorkflow(project)}
                              disabled={actionLoading === project.id}
                              className="p-2 text-green-400 hover:bg-green-400/20 rounded-lg transition-colors disabled:opacity-50"
                              title="Start Workflow"
                            >
                              {actionLoading === project.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Play className="w-4 h-4" />
                              )}
                            </button>
                          )}
                          {project.creation_status === 'completed' && project.posting_status === 'not_posted' && (
                            <button
                              onClick={() => {
                                callEdgeFunction('upload-youtube', { projectId: project.id })
                                loadProjects()
                              }}
                              className="p-2 text-blue-400 hover:bg-blue-400/20 rounded-lg transition-colors"
                              title="Upload to YouTube"
                            >
                              <Upload className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDeleteProject(project.id)}
                            disabled={actionLoading === project.id}
                            className="p-2 text-red-400 hover:bg-red-400/20 rounded-lg transition-colors disabled:opacity-50"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-xl border border-gray-700 w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b border-gray-700">
              <h3 className="font-semibold text-white">Create New Project</h3>
              <button onClick={() => setShowModal(false)} className="p-1 text-gray-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-2">Video Subject</label>
                <input
                  type="text"
                  value={newSubject}
                  onChange={(e) => setNewSubject(e.target.value)}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg py-2 px-3 text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                  placeholder="e.g., Top 10 AI Tools for Developers"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2 px-4 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleCreateProject}
                  disabled={!newSubject.trim() || actionLoading === 'create'}
                  className="flex-1 py-2 px-4 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 rounded-lg transition-colors flex items-center justify-center gap-2"
                >
                  {actionLoading === 'create' && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
