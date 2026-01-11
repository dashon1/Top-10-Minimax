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

    const { user_id, enabled, schedule_time, daily_limit, batch_size } = await req.json()

    if (!user_id) {
      throw new Error('user_id is required')
    }

    // Check if schedule exists
    const { data: existing } = await supabase
      .from('automation_schedules')
      .select('*')
      .eq('user_id', user_id)
      .eq('schedule_type', 'daily_ideas')
      .maybeSingle()

    const scheduleData = {
      user_id,
      schedule_type: 'daily_ideas',
      enabled: enabled ?? false,
      schedule_time: schedule_time || '09:00',
      daily_limit: daily_limit || 10,
      batch_size: batch_size || 5,
      updated_at: new Date().toISOString(),
    }

    if (existing) {
      const { error } = await supabase
        .from('automation_schedules')
        .update(scheduleData)
        .eq('id', existing.id)

      if (error) throw error
    } else {
      const { error } = await supabase
        .from('automation_schedules')
        .insert(scheduleData)

      if (error) throw error
    }

    return new Response(JSON.stringify({ success: true, data: scheduleData }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
