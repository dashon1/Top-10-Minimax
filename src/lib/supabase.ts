import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://db.aimicrotechlink.com'
const supabaseAnonKey = 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJpc3MiOiJzdXBhYmFzZSIsImlhdCI6MTc3NDk4MzI0MCwiZXhwIjo0OTMwNjU2ODQwLCJyb2xlIjoiYW5vbiJ9.rnJ-NTkbn0wkOXIudW6RdlWto61bAunBR8PbORDngUY'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export const EDGE_FUNCTION_BASE = `${supabaseUrl}/functions/v1`

export async function callEdgeFunction<T>(
  functionName: string,
  body?: Record<string, unknown>
): Promise<T> {
  const response = await fetch(`${EDGE_FUNCTION_BASE}/${functionName}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${supabaseAnonKey}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Unknown error' }))
    throw new Error(error.message || `Function call failed: ${response.status}`)
  }
  
  return response.json()
}
