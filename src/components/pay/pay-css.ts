/**
 * The pay check's look, taken from the approved mockup of 2 December 2026
 * (docs/mockups/pay-check-2026-12-02.html in RecOS, sha256 7180093138...) and
 * scoped under .pc so nothing leaks into the rest of the site. Only the frame
 * of the mockup (its Romanian captions and the width switch) is left out.
 */
export const PAY_CSS = `
.pc{
  --stage:#0D1B2A; --stage2:#15293F; --gold:#C9A84C; --green:#23A06B; --paper:#FBFAF6; --ink:#0D1B2A;
  --fg:#EEF2F7; --dim:#93A3B6; --line:#27405C; --slipline:#D9D5C7; --slipdim:#6B6858; --outer:#060C14; --warn:#F0B35A;
  --font:var(--font-pay-sans),"Inter",system-ui,-apple-system,"Segoe UI",sans-serif; --mono:var(--font-pay-mono),"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace;
  color-scheme:dark;background:var(--outer);color:var(--fg);font-family:var(--font);font-size:14px;
  padding:20px max(16px,env(safe-area-inset-left,0px)) 40px;width:100%;
}
.pc *{box-sizing:border-box}
.pc [hidden]{display:none!important}
.pc button:focus-visible,.pc a:focus-visible,.pc input:focus-visible,.pc select:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.pc .frame{margin:0 auto;max-width:1160px;border:1px solid var(--line);border-radius:16px;overflow:clip;background:var(--stage)}
@media (max-width:600px){.pc{padding:0}.pc .frame{border:0;border-radius:0}}
.pc .site{container-type:inline-size;min-height:720px;display:flex;flex-direction:column;
  background:
    linear-gradient(var(--stage),transparent 30%),
    repeating-linear-gradient(0deg,transparent 0 47px,rgba(201,168,76,.05) 47px 48px),
    repeating-linear-gradient(90deg,transparent 0 47px,rgba(201,168,76,.05) 47px 48px),
    radial-gradient(110% 70% at 85% 10%,var(--stage2),var(--stage) 65%)}
.pc .hd{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 28px 10px}
.pc .logo{display:flex;align-items:center;gap:10px;font-weight:800;font-size:17px}
.pc .coin{width:30px;height:30px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#E8CF85,#C9A84C 55%,#9C7E2E);display:grid;place-items:center;color:var(--ink);font-weight:800;font-size:14px}
.pc .flip{background:none;border:1.5px solid var(--line);color:var(--fg);border-radius:999px;font:600 13px var(--font);padding:8px 14px;cursor:pointer;white-space:nowrap;text-decoration:none}
.pc .lng{font:700 12px var(--mono);letter-spacing:.08em;color:var(--dim);display:flex;gap:6px}.pc .lng a{color:var(--dim);text-decoration:none}.pc .lng b{color:var(--fg)}
.pc .trust{padding:0 28px 14px;font:500 11px var(--mono);letter-spacing:.06em;color:var(--dim);display:flex;gap:6px 18px;flex-wrap:wrap}
.pc .trust span::before{content:"";display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--green);margin-right:7px;vertical-align:1px}
.pc .rail{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:0 28px}
.pc .rail div{border-top:3px solid var(--line);padding-top:8px;font:700 11px var(--mono);letter-spacing:.08em;color:var(--dim);text-transform:uppercase}
.pc .rail div.on{border-color:var(--gold);color:var(--fg)}
.pc .rail div.now{color:var(--gold)}
.pc .screen{flex:1;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-areas:"head side" "body side";grid-template-rows:auto 1fr;gap:0 56px;align-content:start;padding:36px 28px 28px}
.pc .a-head{grid-area:head}.pc .a-body{grid-area:body}.pc .a-side{grid-area:side;align-self:start;position:sticky;top:16px}
.pc h2{font-size:54px;line-height:1.0;letter-spacing:-.04em;font-weight:900;margin:0 0 8px;text-wrap:balance}
.pc h2 em{font-style:normal;color:var(--gold)}
.pc .sub{color:var(--dim);font-size:16px;line-height:1.55;max-width:46ch;margin:10px 0 0}
.pc .q{font:700 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--dim);margin:22px 0 10px}
.pc .chips{display:flex;flex-wrap:wrap;gap:8px}
.pc .chips button{border:1.5px solid var(--line);background:rgba(13,27,42,.6);color:var(--fg);border-radius:999px;font:600 15px var(--font);padding:9px 15px;cursor:pointer}
.pc .chips button[aria-pressed="true"]{background:var(--fg);color:var(--ink);border-color:var(--fg)}
.pc .eyebrow{font:700 11px var(--mono);letter-spacing:.12em;color:var(--gold)}
.pc .obp{height:4px;border-radius:4px;background:var(--line);margin:12px 0 22px;max-width:320px}
.pc .obp i{display:block;height:100%;border-radius:4px;background:var(--gold);transition:width .25s}
.pc h2.obq{font-size:40px;margin-bottom:18px}
.pc .obs{display:grid;gap:10px}
.pc .obs.two{grid-template-columns:1fr 1fr}
.pc .ob{position:relative;display:flex;flex-direction:column;justify-content:center;gap:3px;min-height:64px;text-align:left;border:1.5px solid var(--line);border-radius:16px;background:rgba(13,27,42,.7);color:var(--fg);font-family:var(--font);padding:12px 18px;cursor:pointer}
.pc .ob b{font-size:18px}
.pc .obs.one .ob::after{content:"\\203A";position:absolute;right:18px;top:50%;transform:translateY(-50%);color:var(--dim);font-size:22px}
.pc .ob small{font-size:12px;color:var(--dim);line-height:1.3}
.pc .ob[aria-pressed="true"]{background:var(--fg);color:var(--ink);border-color:var(--fg)}
.pc .ob[aria-pressed="true"] small{color:#44556A}
.pc .slip.ghost{opacity:.45}
.pc .slip.ghost.teaser{opacity:1}
@keyframes pcrise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.pc .slip.reveal .row,.pc .slip.reveal .ex,.pc .slip.reveal .home,.pc .slip.reveal .demand{animation:pcrise .5s cubic-bezier(.2,.8,.2,1) both}
.pc .slip.reveal .row{animation-delay:1s}.pc .slip.reveal .row+.row{animation-delay:1.15s}.pc .slip.reveal .row.sum{animation-delay:1.35s}.pc .slip.reveal .ex{animation-delay:1.5s}
.pc .slip.reveal .home{animation-delay:1.9s}.pc .slip.reveal .demand{animation-delay:2.2s}
@media (prefers-reduced-motion:reduce){.pc .slip.reveal .row,.pc .slip.reveal .ex,.pc .slip.reveal .home,.pc .slip.reveal .demand{animation:none}}
.pc .introbtn{flex-wrap:nowrap;gap:12px;margin-top:26px}
.pc .introbtn .btn{flex:1 1 0;min-width:0;height:58px;font-size:15px;padding:0 6px;white-space:nowrap;letter-spacing:-.01em}
.pc .sumr{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:22px}
.pc .sumr span{border:1.5px solid var(--line);border-radius:999px;padding:7px 14px;font-weight:600;font-size:14px}
.pc .stop{margin-top:18px;border:1.5px solid var(--warn);border-radius:14px;padding:14px 16px;line-height:1.5}
.pc .stop b{display:block;color:var(--warn);margin-bottom:2px}
.pc .fine{font-size:13px;color:var(--dim);margin:0;line-height:1.5}
.pc .slip{background:var(--paper);color:var(--ink);border-radius:4px;padding:24px 24px 30px;font-family:var(--mono);position:relative;transform:rotate(1deg);filter:drop-shadow(0 30px 40px rgba(0,0,0,.55));
  -webkit-mask:radial-gradient(circle 7px at 7px 100%,#0000 98%,#000) -7px 0/14px 100%;mask:radial-gradient(circle 7px at 7px 100%,#0000 98%,#000) -7px 0/14px 100%}
.pc .slip .ttl{display:flex;justify-content:space-between;font-size:11px;letter-spacing:.1em;color:var(--slipdim);border-bottom:1.5px dashed var(--slipline);padding-bottom:12px}
.pc .unit{font-size:11px;letter-spacing:.1em;color:var(--slipdim);margin-top:16px}
.pc .big{font-family:var(--font);font-weight:900;font-size:112px;line-height:.92;letter-spacing:-.055em;margin:4px 0 12px;font-variant-numeric:tabular-nums}
.pc .big small{font-size:22px;font-weight:700;letter-spacing:0;margin-left:6px}
.pc .row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;font-size:13px;border-bottom:1px solid var(--slipline)}
.pc .row span:first-child{white-space:nowrap}
.pc .row span:last-child{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.pc .row.off{color:#A9A592}
.pc .row.sum{border-bottom:0;border-top:1.5px dashed var(--slipline);margin-top:6px;font-size:14px}
.pc .home{margin-top:16px;background:#F7E9B8;border:2px solid var(--gold);border-radius:12px;padding:14px}
.pc .cmp .x.ghost{opacity:.25}
.pc .cmp .joke{font:700 14px var(--font);text-align:right}
.pc .home label{display:block;font:800 17px var(--font);letter-spacing:-.01em;color:var(--ink);margin-bottom:10px}
.pc .home label em{display:block;font:500 10px var(--mono);letter-spacing:.1em;color:var(--slipdim);font-style:normal;margin-top:3px}
.pc .home .in{display:flex;gap:8px}
.pc .home input,.pc .home select{height:52px;border:1.5px solid #CFCAB8;border-radius:8px;background:#fff;color:var(--ink);font:700 16px var(--mono);padding:0 10px;color-scheme:light}
.pc .home input{flex:1;min-width:0;font-size:22px}
.pc .home input::placeholder{font:500 15px var(--font);color:#9A957F}
.pc .cmp{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-top:12px;flex-wrap:wrap}
.pc .cmp .x{font-family:var(--font);font-weight:900;font-size:44px;letter-spacing:-.04em;line-height:1}
.pc .cmp span{font:700 16px var(--mono);text-align:right;flex:1}
.pc .cmp .sen{font:800 20px/1.15 var(--font);letter-spacing:-.02em;flex:1 1 100%}
.pc .lift{position:relative;border-color:var(--gold)!important;box-shadow:0 14px 26px -12px rgba(0,0,0,.65),0 0 0 4px rgba(201,168,76,.14)}
.pc .lift.in{animation:pcliftIn .75s cubic-bezier(.2,.8,.2,1) .28s both}
@keyframes pcliftIn{0%{transform:translateY(7px) scale(.962);filter:brightness(.82)}100%{transform:none;filter:none}}
@media (prefers-reduced-motion:reduce){.pc .lift.in{animation:none}}
.pc .pop{position:fixed;inset:0;z-index:50;background:rgba(3,8,14,.72);display:flex;align-items:center;justify-content:center;padding:16px}
.pc .sheet{position:relative;width:min(380px,100%);background:var(--paper);color:var(--ink);border-radius:20px;padding:26px 22px 22px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
.pc .sheet h3{margin:0;font-size:26px;letter-spacing:-.03em;font-weight:900}
.pc .sheet p.for{margin:4px 0 16px;font:500 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--slipdim)}
.pc .sheet.wide{width:min(520px,100%);max-height:86vh;overflow:auto}
.pc .acc{width:100%;display:flex;justify-content:space-between;align-items:center;gap:10px;background:none;border:0;border-top:1px solid var(--slipline);padding:14px 0;font:800 16px var(--font);color:var(--ink);cursor:pointer;text-align:left}
.pc .accb{padding:0 0 12px;font:500 14px/1.5 var(--font);color:var(--ink)}
.pc .accb .ln{padding:7px 0;border-bottom:1px solid var(--slipline)}
.pc .accb .ln a{color:var(--ink)}
.pc .accb .ln em{font:700 10px var(--mono);letter-spacing:.08em;color:#8A6D1C;font-style:normal;margin-left:8px;white-space:nowrap}
.pc .accb .ln.note{font-size:12px;color:var(--slipdim)}
.pc .accb .lb{font:700 11px var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--slipdim);margin:12px 0 8px}
.pc .accb .chips button{border-color:#CFCAB8;background:#fff;color:var(--ink)}
.pc .accb .chips button[aria-pressed="true"]{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.pc .px{position:absolute;top:10px;right:12px;width:40px;height:40px;border:0;background:none;font-size:28px;color:var(--slipdim);cursor:pointer}
@media (max-width:600px){.pc .pop{align-items:flex-end;padding:0}.pc .sheet{width:100%;border-radius:22px 22px 0 0;padding-bottom:max(22px,env(safe-area-inset-bottom,0px))}}
.pc .demand{display:flex;align-items:center;gap:10px;margin-top:14px;font:600 14px var(--font)}
.pc .demand i{width:9px;height:9px;border-radius:50%;background:var(--green);box-shadow:0 0 0 4px rgba(35,160,107,.2);flex:none}
.pc .ex{font-size:10.5px;color:#8A8672;margin-top:12px;line-height:1.5}
.pc .tick{display:none}
.pc .huge{font-weight:900;font-size:150px;line-height:.9;letter-spacing:-.06em;color:var(--gold);font-variant-numeric:tabular-nums}
.pc .hugecap{font-size:18px;font-weight:600;margin-top:8px;max-width:28ch}
.pc .job{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;padding:16px;border:1.5px solid var(--line);border-radius:14px;margin-bottom:10px;background:rgba(13,27,42,.6);color:var(--fg);text-decoration:none}
.pc .job.own{border-color:var(--gold)}
.pc .ours{display:block;font:700 10px var(--mono);letter-spacing:.1em;color:var(--gold);font-style:normal;margin-bottom:4px}
.pc .job b{display:block;font-size:17px}
.pc .job small{color:var(--dim);font-size:13px}
.pc .rb{font:700 12px var(--mono);letter-spacing:.1em;color:#fff;background:var(--green);border-radius:999px;padding:6px 12px}
.pc .link{background:none;border:0;color:var(--dim);font:600 14px var(--font);text-decoration:underline;margin-top:14px;cursor:pointer}
.pc .pathc{display:block;width:100%;text-align:left;border:1.5px solid var(--line);border-radius:14px;padding:16px;margin-bottom:10px;background:rgba(13,27,42,.6);color:var(--fg);font-family:var(--font);cursor:pointer}
.pc .pathc b{display:block;font-size:17px;margin-bottom:4px}.pc .pathc span{color:var(--dim);font-size:14px;line-height:1.45}
.pc .btn{display:inline-flex;align-items:center;justify-content:center;height:54px;padding:0 28px;border-radius:14px;font:700 16px var(--font);cursor:pointer;border:1.5px solid transparent;text-decoration:none}
.pc .btn.go{background:var(--green);color:#fff}
.pc .btn.out{background:transparent;color:var(--fg);border-color:var(--fg)}
.pc .btn[disabled],.pc .btn[aria-disabled="true"]{opacity:.4;cursor:default;pointer-events:none}
.pc .acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:22px}
.pc .nav{position:sticky;bottom:0;z-index:4;display:flex;gap:10px;justify-content:space-between;padding:14px 28px;background:color-mix(in srgb,var(--stage) 94%,transparent);backdrop-filter:blur(8px);border-top:1px solid var(--line)}
.pc .nav .btn{height:50px;white-space:nowrap;padding:0 20px}
.pc .foot{padding:10px 28px 18px;font-size:12px;color:var(--dim)}
@container (max-width:760px){
  .pc .hd{padding:16px 18px 8px}.pc .trust{padding:0 18px 12px}.pc .rail{padding:0 18px}
  .pc .rail div{font-size:10px}
  .pc .screen{grid-template-columns:minmax(0,1fr);grid-template-areas:"head" "side" "body";padding:24px 18px 20px}
  .pc .a-side{position:static;margin-top:20px}
  .pc h2{font-size:36px}
  .pc .big{font-size:92px}
  .pc h2.obq{font-size:30px}
  .pc .s-ob .obside{display:none}
  .pc .s-ob{grid-template-areas:"head" "body" "side"}
  .pc .ob{min-height:58px}
  .pc .obs.one{grid-template-columns:1fr;gap:12px}
  .pc .huge{font-size:112px}
  .pc .slip{transform:none}
  .pc .tick{display:flex;position:sticky;top:0;z-index:3;margin:0 -18px 14px;padding:10px 18px;background:var(--gold);color:var(--ink);font:700 13px var(--mono);justify-content:space-between;gap:10px}
  .pc .nav{padding:12px 18px}.pc .nav .btn{flex:1}.pc .nav .backbtn{flex:0 0 auto}
  .pc .foot{padding:8px 18px 16px}
  .pc .acts .btn{flex:1}
  .pc .s-rev{grid-template-areas:"head" "body" "side"}
}
`;
