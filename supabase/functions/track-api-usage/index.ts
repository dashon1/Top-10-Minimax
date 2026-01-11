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

    const { service, endpoint, tokens_used, user_id } = await req.json()

    if (!service) {
      throw new Error('Service name is required')
    }

    const today = new Date().toISOString().split('T')[0]

    // Check if there's already an entry for this service today
    const { data: existing } = await supabase
      .from('api_usage')
      .select('*')
      .eq('service', service)
      .eq('date', today)
      .eq('user_id', user_id || null)
      .maybeSingle()

    if (existing) {
      // Update existing record
      const { error } = await supabase
        .from('api_usage')
        .update({
          call_count: existing.call_count + 1,
          tokens_used: existing.tokens_used + (tokens_used || 0),
        })
        .eq('id', existing.id)

      if (error) throw error
    } else {
      // Insert new record
      const { error } = await supabase
        .from('api_usage')
        .insert({
          service,
          endpoint: endpoint || null,
          tokens_used: tokens_used || 0,
          user_id: user_id || null,
          date: today,
        })

      if (error) throw error
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
