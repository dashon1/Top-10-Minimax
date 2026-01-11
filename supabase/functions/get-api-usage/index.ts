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
    const supabase = createClient(supabaseUrl, supabaseKey)

    const { user_id, days = 1 } = await req.json()

    const startDate = new Date()
    startDate.setDate(startDate.getDate() - days + 1)
    const startDateStr = startDate.toISOString().split('T')[0]

    let query = supabase
      .from('api_usage')
      .select('service, call_count, tokens_used, date')
      .gte('date', startDateStr)
      .order('date', { ascending: false })

    if (user_id) {
      query = query.eq('user_id', user_id)
    }

    const { data, error } = await query

    if (error) throw error

    // Aggregate by service
    const usage: Record<string, { calls: number; tokens: number }> = {
      openrouter: { calls: 0, tokens: 0 },
      json2video: { calls: 0, tokens: 0 },
      elevenlabs: { calls: 0, tokens: 0 },
    }

    for (const row of data || []) {
      const service = row.service.toLowerCase()
      if (usage[service]) {
        usage[service].calls += row.call_count
        usage[service].tokens += row.tokens_used
      }
    }

    return new Response(JSON.stringify({ data: usage }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
