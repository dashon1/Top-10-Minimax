import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const openrouterKey = Deno.env.get('OPENROUTER_API_KEY')
    const supabase = createClient(supabaseUrl, supabaseKey)

    // Get all enabled schedules that need to run
    const now = new Date()
    const currentTime = now.toTimeString().slice(0, 5) // HH:MM format

    const { data: schedules, error: scheduleError } = await supabase
      .from('automation_schedules')
      .select('*')
      .eq('enabled', true)
      .eq('schedule_type', 'daily_ideas')
      .lte('schedule_time', currentTime)

    if (scheduleError) throw scheduleError

    const results = []

    for (const schedule of schedules || []) {
      // Check if already run today
      if (schedule.last_run_at) {
        const lastRun = new Date(schedule.last_run_at)
        if (lastRun.toDateString() === now.toDateString()) {
          continue // Already run today
        }
      }

      // Generate ideas for this user
      const ideas = await generateIdeas(openrouterKey, schedule.daily_limit || 10)

      // Insert projects
      for (const idea of ideas) {
        await supabase.from('video_projects').insert({
          user_id: schedule.user_id,
          subject: idea,
          creation_status: 'pending',
          posting_status: 'not_posted',
        })
      }

      // Track API usage
      await supabase.from('api_usage').insert({
        user_id: schedule.user_id,
        service: 'openrouter',
        endpoint: 'chat/completions',
        call_count: 1,
        tokens_used: ideas.length * 50, // Estimate
      })

      // Update last run time
      await supabase
        .from('automation_schedules')
        .update({
          last_run_at: now.toISOString(),
          next_run_at: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
        })
        .eq('id', schedule.id)

      // Log workflow run
      await supabase.from('workflow_runs').insert({
        project_id: null,
        step: 'Scheduled Idea Generation',
        status: 'completed',
        message: `Generated ${ideas.length} ideas for user`,
        started_at: now.toISOString(),
        completed_at: now.toISOString(),
      })

      results.push({ user_id: schedule.user_id, ideas_generated: ideas.length })
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})

async function generateIdeas(apiKey: string | undefined, count: number): Promise<string[]> {
  if (!apiKey) {
    // Return placeholder ideas if no API key
    return Array.from({ length: count }, (_, i) => `Video Idea ${i + 1}: AI Technology Trends`)
  }

  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a YouTube content strategist. Generate engaging video topic ideas.',
          },
          {
            role: 'user',
            content: `Generate exactly ${count} unique, engaging YouTube video topic ideas about technology and AI. Return only the topics, one per line, no numbering.`,
          },
        ],
        max_tokens: 500,
      }),
    })

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content || ''
    const ideas = content.split('\n').filter((line: string) => line.trim()).slice(0, count)
    
    return ideas.length > 0 ? ideas : [`Top ${count} AI Tools in 2024`]
  } catch {
    return Array.from({ length: count }, (_, i) => `Video Idea ${i + 1}: Technology Trends`)
  }
}
