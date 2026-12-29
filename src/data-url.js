/** The address of a data file, with the version of the data the build was made for: a page then never pairs a cached file
 * with files of another build. @param {string} path */
export const dataUrl = path => `/data/${path}${typeof __DATA_VERSION__ === 'undefined' || !__DATA_VERSION__ ? '' : `?v=${__DATA_VERSION__}`}`
