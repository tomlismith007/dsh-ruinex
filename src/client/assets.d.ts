/**
 * Style sheets are bundled as text: `scripts/build.mjs` loads `.css` with the
 * esbuild `text` loader, so an import yields the file's contents as a string
 * that a feature mounts into a `<style>` element.
 */
declare module '*.css' {
  const text: string
  export default text
}

/** Vendor lockups are inlined markup, so the row can inherit its own text colour. */
declare module '*.svg' {
  const markup: string
  export default markup
}

declare namespace NodeJS {
  interface Require {
    /**
     * Resolve a file the package ships through its `exports` map. The DSH
     * loader rewrites this to a document-relative URL for an active plugin.
     */
    asset(reference: string): string
  }
}
