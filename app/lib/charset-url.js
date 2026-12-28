/** The address of a set file, with the version of the build's set data: a page then never pairs a
 * cached catalogue with members, codes or tables of another deployment. @param {string} path */
export const charsetUrl = path => `/charsets/${path}${typeof __CHARSETS_VERSION__ === 'undefined' ? '' : `?v=${__CHARSETS_VERSION__}`}`
