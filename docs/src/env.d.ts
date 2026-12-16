declare module 'virtual:arc-loaders' {
  export const ARC_LOADERS: Record<string, () => Promise<unknown>>;
}
