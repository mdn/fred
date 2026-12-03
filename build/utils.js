import { fdir } from "fdir";

/**
 * Returns sorted paths, since `fdir` yields them in filesystem/async order.
 * @param {string} root
 * @param {(path: string, isDirectory: boolean) => boolean} filter
 */
export async function crawl(root, filter) {
  const files = await new fdir()
    .withPathSeparator("/")
    .withFullPaths()
    .withErrors()
    .filter(filter)
    .crawl(root)
    .withPromise();
  return files.toSorted();
}
