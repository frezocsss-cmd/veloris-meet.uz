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

/**
 * Server-only mapping between a Firebase UID and the Supabase user UUID.
 * RLS is enabled and no anon/authenticated grants exist; only the service
 * role can read or write this table.
 */
export interface FirebaseIdentityRow {
  firebase_uid: string
  user_id: string
  created_at: string
  updated_at: string
}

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
      firebase_identities: {
        Row: Row<FirebaseIdentityRow>
        Insert: Insert<FirebaseIdentityRow, 'firebase_uid' | 'user_id'>
        Update: Row<Partial<FirebaseIdentityRow>>
        Relationships: []
      }
    }
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}
