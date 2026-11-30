import type { ChatMessage, Meeting, MeetingParticipant, Profile } from './contracts.js'

/**
 * Minimal generated-style database types for the Supabase client.
 * Column names mirror `database/migrations` and `shared/types` exactly.
 *
 * The mapped `Row<T>` helper gives these interfaces an implicit index
 * signature, which recent @supabase/postgrest-js versions require.
 */
type Row<T extends object> = { [K in keyof T]: T[K] }

type Insert<T extends object, Required extends keyof T> = Row<
  Pick<T, Required> & Partial<Omit<T, Required>>
>

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Row<Profile>
        Insert: Insert<Profile, 'id' | 'email' | 'full_name'>
        Update: Row<Partial<Profile>>
        Relationships: []
      }
      meetings: {
        Row: Row<Meeting>
        Insert: Insert<Meeting, 'code' | 'host_id'>
        Update: Row<Partial<Meeting>>
        Relationships: []
      }
      meeting_participants: {
        Row: Row<MeetingParticipant>
        Insert: Insert<MeetingParticipant, 'meeting_id' | 'user_id' | 'display_name'>
        Update: Row<Partial<MeetingParticipant>>
        Relationships: []
      }
      meeting_messages: {
        Row: Row<ChatMessage>
        Insert: Insert<ChatMessage, 'id' | 'meeting_id' | 'sender_id' | 'sender_name' | 'body'>
        Update: Row<Partial<ChatMessage>>
        Relationships: []
      }
    }
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}
