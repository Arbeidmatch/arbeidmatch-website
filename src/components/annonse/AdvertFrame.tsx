/**
 * The approved advert form (and the firm's panel) inside the site's own header
 * and footer, so a visitor can always leave it (his ask, 19 December 2026:
 * "cine intra nu mai iese daca vrea"). The approved page runs unchanged in a
 * same-origin frame that fills the screen under the header; the footer follows.
 */
export default function AdvertFrame({ src, title }: { src: string; title: string }) {
  return (
    <div className="ams am-frame">
      <iframe src={src} title={title} className="am-frame-f" />
    </div>
  );
}
