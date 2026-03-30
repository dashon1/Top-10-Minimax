import React, { useEffect, useState } from 'react'
import { supabase, callEdgeFunction } from '../lib/supabase'
import type { VideoProject, WorkflowRun, VideoRender } from '../types/database'
import {
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
  Play,
  RefreshCw,
  ArrowRight,
  Sparkles,
  FileText,
  Video,
  Upload,
  ExternalLink,
  Download,
  Copy
} from 'lucide-react'

interface WorkflowStep {
  id: string
  name: string
  icon: React.ElementType
  description: string
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  { id: 'idea', name: 'Generate Idea', icon: Sparkles, description: 'AI generates video topic' },
  { id: 'script', name: 'Create Script', icon: FileText, description: 'Generate intro, outro & rankings' },
  { id: 'render', name: 'Render Video', icon: Video, description: 'JSON2Video rendering' },
  { id: 'upload', name: 'Upload', icon: Upload, description: 'Upload to YouTube' },
]

export function WorkflowPage() {
  const [projects, setProjects] = useState<VideoProject[]>([])
  const [selectedProject, setSelectedProject] = useState<VideoProject | null>(null)
  const [workflowRuns, setWorkflowRuns] = useState<WorkflowRun[]>([])
  const [renders, setRenders] = useState<VideoRender[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [polling, setPolling] = useState(false)
  const [lastPollData, setLastPollData] = useState<any>(null)

  useEffect(() => {
    loadData()
  }, []) // Only run once on mount

  // Separate effect for realtime subscriptions
  useEffect(() => {
    if (!selectedProject) return

    // Real-time subscriptions
    const channel = supabase
      .channel('workflow-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'workflow_runs' }, () => {
        loadWorkflowRuns(selectedProject.id)
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'video_renders' }, () => {
        loadRenders(selectedProject.id)
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [selectedProject?.id])

  // Auto-polling for video renders in progress
  useEffect(() => {
    let pollInterval: NodeJS.Timeout | null = null
    
    if (selectedProject && renders.length > 0) {
      const currentRender = renders[0]
      const isRendering = currentRender.status === 'processing'
      
      if (isRendering && !polling) {
        setPolling(true)
        // Poll every 5 seconds when video is rendering
        pollInterval = setInterval(async () => {
          await handlePollStatus()
        }, 5000)
      } else if (!isRendering && polling) {
        setPolling(false)
        if (pollInterval) {
          clearInterval(pollInterval)
          pollInterval = null
        }
      }
    }
    
    return () => {
      if (pollInterval) {
        clearInterval(pollInterval)
      }
    }
  }, [selectedProject, renders, polling])

  async function loadData(forceRefresh = false) {
    setLoading(true)
    try {
      const { data } = await supabase
        .from('video_projects')
        .select('*')
        .order('created_at', { ascending: false })

      setProjects(data || [])
      if (data && data.length > 0) {
        // Only set selectedProject if none is selected or forceRefresh
        const projectToUse = (!selectedProject || forceRefresh) ? data[0] : 
          data.find(p => p.id === selectedProject.id) || data[0]
        if (!selectedProject || selectedProject.id !== projectToUse.id) {
          setSelectedProject(projectToUse)
        }
        await loadWorkflowRuns(projectToUse.id)
        await loadRenders(projectToUse.id)
      }
    } finally {
      setLoading(false)
    }
  }

  async function loadWorkflowRuns(projectId: string) {
    const { data } = await supabase
      .from('workflow_runs')
      .select('*')
      .eq('project_id', projectId)
      .order('started_at', { ascending: false })
    setWorkflowRuns(data || [])
  }

  async function loadRenders(projectId: string) {
    const { data } = await supabase
      .from('video_renders')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false })
    setRenders(data || [])
  }

  async function handleRunStep(step: string) {
    if (!selectedProject) return
    
    // Allow users to retry failed steps
    const currentStatus = getStepStatus(step)
    if (currentStatus === 'running') {
      console.log('Step already running, skipping...')
      return
    }
    
    setActionLoading(true)
    try {
      console.log(`Starting workflow step: ${step} for project: ${selectedProject.id}`)
      
      if (step === 'render') {
        // Use simple workflow for reliable video generation
        console.log('Calling simple-workflow...')
        const result = await callEdgeFunction('simple-workflow', { 
          projectId: selectedProject.id
        })
        console.log('Simple workflow result:', result)
      } else if (step === 'script') {
        // For script generation, use create-script-fixed for guaranteed 10 items
        console.log('Calling create-script-fixed...')
        const result = await callEdgeFunction('create-script-fixed', { 
          subject: selectedProject.subject,
          scriptType: 'both'
        })
        console.log('Script generation result:', result)
      } else if (step === 'idea') {
        console.log('Generating video ideas...')
        const result = await callEdgeFunction('generate-video-ideas', { 
          subject: selectedProject.subject 
        })
        console.log('Idea generation result:', result)
      } else if (step === 'upload') {
        console.log('Uploading to YouTube...')
        const result = await callEdgeFunction('upload-youtube', { 
          projectId: selectedProject.id 
        })
        console.log('YouTube upload result:', result)
      }
      
      // Reload data to show updated status
      console.log('Reloading workflow data...')
      await loadWorkflowRuns(selectedProject.id)
      await loadRenders(selectedProject.id)
      
      console.log('Workflow step completed successfully')
    } catch (err: any) {
      console.error('Error running step:', err)
      alert(`Workflow step failed: ${err.message || 'Unknown error'}. Please try again.`)
    } finally {
      setActionLoading(false)
    }
  }

  async function handlePollStatus() {
    if (!selectedProject) return
    try {
      const result: any = await callEdgeFunction('poll-video-status', { 
        project: selectedProject.id,
        projectId: selectedProject.id 
      })
      
      // Store the detailed poll data for display
      if (result?.data) {
        setLastPollData(result.data)
        
        // If status changed, reload renders
        const currentRender = renders[0]
        const newStatus = result.data.status
        
        if (!currentRender || currentRender.status !== newStatus) {
          await loadRenders(selectedProject.id)
        }
      }
    } catch (err) {
      console.error('Error polling status:', err)
    }
  }

  const getStepStatus = (stepId: string): 'pending' | 'running' | 'completed' | 'failed' => {
    // First check video_renders for render status
    if (stepId === 'render' && renders.length > 0) {
      const render = renders[0]
      if (render.status === 'completed') return 'completed'
      if (render.status === 'processing') return 'running'
      if (render.status === 'failed') return 'failed'
    }
    
    // Check workflow_runs for other steps
    const run = workflowRuns.find(r => r.step.toLowerCase().includes(stepId))
    return run?.status || 'pending'
  }

  const currentRender = renders[0]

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
          <h1 className="text-2xl font-bold text-white">Workflow Monitor</h1>
          <p className="text-gray-400 mt-1">Track and control video generation workflow</p>
        </div>
        <button
          onClick={async () => {
            try {
              setLoading(true)
              await loadData()
              console.log('Workflow page refreshed successfully')
            } catch (err) {
              console.error('Refresh failed:', err)
              alert('Failed to refresh. Please try again.')
            } finally {
              setLoading(false)
            }
          }}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Project Selector */}
      <div className="bg-gray-800 rounded-xl border border-gray-700 p-4">
        <label className="block text-sm text-gray-400 mb-2">Select Project</label>
        <select
          value={selectedProject?.id || ''}
          onChange={(e) => {
            const project = projects.find(p => p.id === e.target.value)
            setSelectedProject(project || null)
            if (project) {
              loadWorkflowRuns(project.id)
              loadRenders(project.id)
            }
          }}
          className="w-full bg-gray-700 border border-gray-600 rounded-lg py-2 px-3 text-white focus:outline-none focus:border-orange-500"
        >
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.subject}
            </option>
          ))}
        </select>
      </div>

      {/* Workflow Steps */}
      <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-semibold text-white">Workflow Steps</h2>
          <button
            onClick={() => {
              if (selectedProject) {
                handleRunStep('render')
              }
            }}
            disabled={!selectedProject}
            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors disabled:opacity-50"
          >
            🚀 Quick Render Test
          </button>
        </div>
        <div className="flex flex-col lg:flex-row items-start lg:items-center gap-4 lg:gap-2">
          {WORKFLOW_STEPS.map((step, index) => {
            const status = getStepStatus(step.id)
            const StatusIcon = status === 'completed' ? CheckCircle :
                              status === 'failed' ? XCircle :
                              status === 'running' ? Loader2 : Clock

            return (
              <React.Fragment key={step.id}>
                <div className={`flex-1 w-full lg:w-auto p-4 rounded-lg border ${
                  status === 'completed' ? 'bg-green-500/10 border-green-500/30' :
                  status === 'running' ? 'bg-blue-500/10 border-blue-500/30' :
                  status === 'failed' ? 'bg-red-500/10 border-red-500/30' :
                  'bg-gray-700/50 border-gray-600'
                }`}>
                  <div className="flex items-center gap-3 mb-2">
                    <div className={`p-2 rounded-lg ${
                      status === 'completed' ? 'bg-green-500/20 text-green-400' :
                      status === 'running' ? 'bg-blue-500/20 text-blue-400' :
                      status === 'failed' ? 'bg-red-500/20 text-red-400' :
                      'bg-gray-600 text-gray-400'
                    }`}>
                      <step.icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-medium text-white text-sm">{step.name}</h3>
                      <p className="text-xs text-gray-400">{step.description}</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={`text-xs flex items-center gap-1 ${
                      status === 'completed' ? 'text-green-400' :
                      status === 'running' ? 'text-blue-400' :
                      status === 'failed' ? 'text-red-400' :
                      'text-gray-500'
                    }`}>
                      <StatusIcon className={`w-3 h-3 ${status === 'running' ? 'animate-spin' : ''}`} />
                      {status}
                    </span>
                    <button
                      onClick={() => handleRunStep(step.id)}
                      disabled={actionLoading && status === 'running'}
                      className={`text-xs px-2 py-1 rounded transition-colors ${
                        status === 'completed' 
                          ? 'bg-green-500/20 text-green-400 hover:bg-green-500/30' 
                          : status === 'failed'
                          ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30'
                          : status === 'running'
                          ? 'bg-blue-500/20 text-blue-400'
                          : 'bg-orange-500/20 text-orange-400 hover:bg-orange-500/30'
                      } disabled:opacity-50`}
                      title={status === 'completed' ? 'Run again' : status === 'running' ? 'Currently running' : `Run ${step.name}`}
                    >
                      <Play className={`w-3 h-3 ${actionLoading ? 'animate-pulse' : ''}`} />
                    </button>
                  </div>
                </div>
                {index < WORKFLOW_STEPS.length - 1 && (
                  <ArrowRight className="hidden lg:block w-5 h-5 text-gray-600 flex-shrink-0" />
                )}
              </React.Fragment>
            )
          })}
        </div>
      </div>

      {/* Video Completion Banner */}
      {currentRender?.status === 'completed' && currentRender?.video_url && (
        <div className="bg-gradient-to-r from-green-500/20 to-emerald-500/20 border border-green-500/50 rounded-xl p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-green-500/30 rounded-lg">
              <CheckCircle className="w-6 h-6 text-green-400" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-white">Video Generation Complete!</h2>
              <p className="text-green-300">Your video is ready for download</p>
            </div>
          </div>
          
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-green-300 mb-1">Video URL</label>
                <div className="flex items-center gap-2">
                  <code className="flex-1 text-sm text-green-100 bg-gray-900/50 p-3 rounded border overflow-x-auto">
                    {currentRender.video_url}
                  </code>
                  <button
                    onClick={() => navigator.clipboard.writeText(currentRender.video_url!)}
                    className="flex-shrink-0 p-3 text-green-400 hover:bg-green-500/20 rounded transition-colors"
                    title="Copy URL"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              <div className="flex gap-3">
                <a
                  href={currentRender.video_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-6 py-3 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors font-medium"
                >
                  <Download className="w-5 h-5" />
                  Download Video
                </a>
                <button
                  onClick={() => navigator.clipboard.writeText(currentRender.video_url!)}
                  className="flex items-center gap-2 px-6 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
                >
                  <ExternalLink className="w-5 h-5" />
                  Copy URL
                </button>
              </div>
            </div>
            
            <div className="bg-gray-800/50 rounded-lg p-4">
              <h3 className="text-sm font-medium text-green-300 mb-2">Video Details</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Status:</span>
                  <span className="text-green-400 font-medium">Completed</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Progress:</span>
                  <span className="text-green-400 font-medium">100%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Generated:</span>
                  <span className="text-white">
                    {new Date(currentRender.updated_at).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Render Progress */}
      {currentRender && (
        <div className="bg-gray-800 rounded-xl border border-gray-700 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-white">Video Render Progress</h2>
              {polling && (
                <div className="flex items-center gap-1 text-blue-400 text-xs">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Auto-polling
                </div>
              )}
            </div>
            <button
              onClick={async () => {
                try {
                  setActionLoading(true)
                  await handlePollStatus()
                  console.log('Status polled successfully')
                } catch (err) {
                  console.error('Polling failed:', err)
                  alert('Failed to poll status. Please try again.')
                } finally {
                  setActionLoading(false)
                }
              }}
              disabled={actionLoading}
              className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-700 hover:bg-gray-600 rounded-lg transition-colors disabled:opacity-50"
            >
              {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              Poll Now
            </button>
          </div>
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-gray-400">Progress</span>
                <span className="text-sm font-medium text-white">{currentRender.progress}%</span>
              </div>
              <div className="h-3 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-orange-500 to-yellow-500 transition-all duration-500"
                  style={{ width: `${currentRender.progress}%` }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-400">Status</span>
              <span className={`font-medium ${
                currentRender.status === 'completed' ? 'text-green-400' :
                currentRender.status === 'processing' ? 'text-blue-400' :
                currentRender.status === 'failed' ? 'text-red-400' :
                'text-gray-400'
              }`}>
                {currentRender.status}
              </span>
            </div>
            
            {/* Show detailed status from poll */}
            {lastPollData && (
              <div className="p-3 bg-gray-700/50 rounded-lg border border-gray-600">
                <div className="text-xs text-gray-400 mb-2">JSON2Video Status</div>
                <div className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-gray-400">Project ID:</span>
                    <span className="text-white font-mono text-xs">{lastPollData.project}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-400">Movie Status:</span>
                    <span className={`font-medium ${
                      lastPollData.status === 'done' ? 'text-green-400' :
                      lastPollData.status === 'running' || lastPollData.status === 'preparing' ? 'text-blue-400' :
                      lastPollData.status === 'error' ? 'text-red-400' :
                      'text-gray-400'
                    }`}>
                      {lastPollData.status}
                    </span>
                  </div>
                  {lastPollData.movie?.progress !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-gray-400">Movie Progress:</span>
                      <span className="text-white">{lastPollData.movie.progress}%</span>
                    </div>
                  )}
                  {lastPollData.movie?.downloading_assets && (
                    <div className="text-blue-400 text-xs">
                      📥 Downloading assets...
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {/* Show video URL from poll data or render data */}
            {(lastPollData?.videoUrl || currentRender.video_url) && (
              <div className="space-y-3">
                <div className="p-4 bg-green-500/10 border border-green-500/30 rounded-lg">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-green-400" />
                      <span className="font-medium text-green-400">Video Ready for Download</span>
                    </div>
                    <span className="text-xs text-green-400/80">100% Complete</span>
                  </div>
                  
                  <div className="flex items-center gap-2 mb-3">
                    <code className="flex-1 text-sm text-green-100 bg-gray-900/50 p-2 rounded border overflow-x-auto">
                      {lastPollData?.videoUrl || currentRender.video_url}
                    </code>
                    <button
                      onClick={() => navigator.clipboard.writeText(lastPollData?.videoUrl || currentRender.video_url!)}
                      className="flex-shrink-0 p-2 text-green-400 hover:bg-green-500/20 rounded transition-colors"
                      title="Copy URL"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  
                  <div className="flex gap-2">
                    <a
                      href={lastPollData?.videoUrl || currentRender.video_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 flex items-center justify-center gap-2 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg transition-colors font-medium"
                    >
                      <Download className="w-4 h-4" />
                      Download
                    </a>
                    <button
                      onClick={() => navigator.clipboard.writeText(lastPollData?.videoUrl || currentRender.video_url!)}
                      className="flex items-center justify-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Copy
                    </button>
                  </div>
                </div>
              </div>
            )}
            
            {currentRender.error_message && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                <div className="font-medium mb-1">Render Error:</div>
                {currentRender.error_message}
              </div>
            )}
            
            {lastPollData?.errorMessage && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                <div className="font-medium mb-1">JSON2Video Error:</div>
                {lastPollData.errorMessage}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Runs */}
      <div className="bg-gray-800 rounded-xl border border-gray-700">
        <div className="p-4 border-b border-gray-700">
          <h2 className="font-semibold text-white">Recent Workflow Runs</h2>
        </div>
        <div className="divide-y divide-gray-700">
          {workflowRuns.length === 0 ? (
            <div className="p-8 text-center text-gray-400">
              No workflow runs for this project yet
            </div>
          ) : (
            workflowRuns.slice(0, 10).map((run) => (
              <div key={run.id} className="p-4 flex items-center gap-4">
                <div className={`w-2 h-2 rounded-full ${
                  run.status === 'completed' ? 'bg-green-400' :
                  run.status === 'running' ? 'bg-blue-400 animate-pulse' :
                  run.status === 'failed' ? 'bg-red-400' : 'bg-gray-400'
                }`} />
                <div className="flex-1">
                  <p className="text-sm text-white font-medium">{run.step}</p>
                  <p className="text-xs text-gray-400">{run.message || 'No message'}</p>
                </div>
                <span className="text-xs text-gray-500">
                  {new Date(run.started_at).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
