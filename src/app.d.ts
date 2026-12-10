declare global {
  namespace App {}
}
interface ImportMetaEnv {
  readonly VITE_SIGNAL_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
}
export {};
