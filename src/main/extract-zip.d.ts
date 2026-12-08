declare module 'extract-zip' {
  type ExtractOptions = { dir: string };
  function extract(zipPath: string, opts: ExtractOptions): Promise<void>;
  export default extract;
}
