import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://mylkrehktrrltdpoaxbr.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im15bGtyZWhrdHJybHRkcG9heGJyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU2ODYzMDQsImV4cCI6MjA4MTI2MjMwNH0.ENgogIKcdDtkBM1IuQMSETHv1kc5peb9gmBImxPkNgM'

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
