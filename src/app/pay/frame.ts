/** ORDER 950: /pay?frame=1 is the pay check drawn inside Glimt's window; any other value is the page itself. */
export function payFramed(raw: string | string[] | undefined): boolean {
  return raw === "1";
}

/** Inside Glimt's frame the site's own header and footer would be drawn a second time under Glimt's close button. */
export const PAY_FRAME_CSS = ".am-skip,.s-h,.s-f,.fab{display:none!important}";
