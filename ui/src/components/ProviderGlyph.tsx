import { useId } from 'react'

// Official monochrome brand silhouettes (24x24 viewBox, inlined for strict zero-network CSP).
export const OFFICIAL_PATHS = {
  claude:
    'm4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z',
  anthropic:
    'M17.3041 3.541h-3.6718l6.696 16.918H24Zm-10.6082 0L0 20.459h3.7442l1.3693-3.5527h7.0052l1.3693 3.5528h3.7442L10.5363 3.5409Zm-.3712 10.2232 2.2914-5.9456 2.2914 5.9456Z',
  deepseek:
    'M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z',
  gemini:
    'M20.616 10.835a14.147 14.147 0 01-4.45-3.001 14.111 14.111 0 01-3.678-6.452.503.503 0 00-.975 0 14.134 14.134 0 01-3.679 6.452 14.155 14.155 0 01-4.45 3.001c-.65.28-1.318.505-2.002.678a.502.502 0 000 .975c.684.172 1.35.397 2.002.677a14.147 14.147 0 014.45 3.001 14.112 14.112 0 013.679 6.453.502.502 0 00.975 0c.172-.685.397-1.351.677-2.003a14.145 14.145 0 013.001-4.45 14.113 14.113 0 016.453-3.678.503.503 0 000-.975 13.245 13.245 0 01-2.003-.678z',
  openai:
    'M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z',
  mcp:
    'M13.85 0a4.16 4.16 0 0 0-2.95 1.217L1.456 10.66a.835.835 0 0 0 0 1.18.835.835 0 0 0 1.18 0l9.442-9.442a2.49 2.49 0 0 1 3.541 0 2.49 2.49 0 0 1 0 3.541L8.59 12.97l-.1.1a.835.835 0 0 0 0 1.18.835.835 0 0 0 1.18 0l.1-.098 7.03-7.034a2.49 2.49 0 0 1 3.542 0l.049.05a2.49 2.49 0 0 1 0 3.54l-8.54 8.54a1.96 1.96 0 0 0 0 2.755l1.753 1.753a.835.835 0 0 0 1.18 0 .835.835 0 0 0 0-1.18l-1.753-1.753a.266.266 0 0 1 0-.394l8.54-8.54a4.185 4.185 0 0 0 0-5.9l-.05-.05a4.16 4.16 0 0 0-2.95-1.218c-.2 0-.401.02-.6.048a4.17 4.17 0 0 0-1.17-3.552A4.16 4.16 0 0 0 13.85 0m0 3.333a.84.84 0 0 0-.59.245L6.275 10.56a4.186 4.186 0 0 0 0 5.902 4.186 4.186 0 0 0 5.902 0L19.16 9.48a.835.835 0 0 0 0-1.18.835.835 0 0 0-1.18 0l-6.985 6.984a2.49 2.49 0 0 1-3.54 0 2.49 2.49 0 0 1 0-3.54l6.983-6.985a.835.835 0 0 0 0-1.18.84.84 0 0 0-.59-.245',
} as const

// Official 4-color Google Gemini sparkle gradients (Blue + Green + Red + Yellow).
export function GeminiColorMark({ className }: { className?: string }) {
  const id = useId()
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <defs>
      <linearGradient id={id + '-g'} gradientUnits="userSpaceOnUse" x1="7" y1="15.5" x2="11" y2="12">
        <stop stopColor="#08B962" />
        <stop offset="1" stopColor="#08B962" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={id + '-r'} gradientUnits="userSpaceOnUse" x1="8" y1="5.5" x2="11.5" y2="11">
        <stop stopColor="#F94543" />
        <stop offset="1" stopColor="#F94543" stopOpacity="0" />
      </linearGradient>
      <linearGradient id={id + '-y'} gradientUnits="userSpaceOnUse" x1="3.5" y1="13.5" x2="17.5" y2="12">
        <stop stopColor="#FABC12" />
        <stop offset=".46" stopColor="#FABC12" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d={OFFICIAL_PATHS.gemini} fill="#3186FF" />
    <path d={OFFICIAL_PATHS.gemini} fill={`url(#${id}-g)`} />
    <path d={OFFICIAL_PATHS.gemini} fill={`url(#${id}-r)`} />
    <path d={OFFICIAL_PATHS.gemini} fill={`url(#${id}-y)`} />
  </svg>
}

function resolveGlyph(glyph: string, provider?: string, agentType?: string) {
  const hint = (agentType || '').toLowerCase()
  if (glyph === 'plug' && (hint.includes('openai') || hint.includes('codex'))) return 'openai'
  if (glyph === 'plug' && hint.includes('anthropic')) return 'anthropic'
  if (glyph === 'plug' && hint.includes('claude')) return 'claude'
  if (glyph === 'plug' && (hint.includes('deepseek') || hint.includes('dsh'))) return 'deepseek'
  if (glyph === 'plug' && hint.includes('gemini')) return 'gemini'
  if (provider === 'claude') return 'claude'
  if (provider === 'dsh') return 'deepseek'
  return glyph
}

function filledBrand(path: string, grad: string, scale = 1.06, evenOdd = false) {
  const offset = (32 - 24 * scale) / 2
  return <g transform={`translate(${offset.toFixed(2)} ${offset.toFixed(2)}) scale(${scale})`}>
    <path d={path} fill={`url(#${grad})`} stroke="none" fillRule={evenOdd ? 'evenodd' : undefined} />
  </g>
}

function emblem(kind: string, grad: string) {
  switch (kind) {
    case 'core':
      return <>
        <g transform="translate(1.8 1.8) scale(1.183)" stroke="none">
          <path d={OFFICIAL_PATHS.gemini} fill="#3186FF" />
          <path d={OFFICIAL_PATHS.gemini} fill={`url(#${grad}-g)`} />
          <path d={OFFICIAL_PATHS.gemini} fill={`url(#${grad}-r)`} />
          <path d={OFFICIAL_PATHS.gemini} fill={`url(#${grad}-y)`} />
        </g>
        <path opacity=".45" d="m6.4 8.6-1.4-3.6 3.6 1.4M23.4 6.4l3.6-1.4-1.4 3.6M25.6 23.4l1.4 3.6-3.6-1.4M8.6 25.6l-3.6 1.4 1.4-3.6"
          strokeWidth=".8" />
      </>
    case 'claude':
    case 'starburst':
      return filledBrand(OFFICIAL_PATHS.claude, grad, 1.08)
    case 'anthropic':
      return filledBrand(OFFICIAL_PATHS.anthropic, grad, 1.02)
    case 'deepseek':
    case 'dsh':
    case 'prism':
      return filledBrand(OFFICIAL_PATHS.deepseek, grad, 1.12, true)
    case 'openai':
    case 'codex':
      return filledBrand(OFFICIAL_PATHS.openai, grad, 1.04)
    case 'gemini':
      return filledBrand(OFFICIAL_PATHS.gemini, grad, 1.06)
    case 'mcp':
    case 'plug':
      return filledBrand(OFFICIAL_PATHS.mcp, grad, 1.02)
    case 'diamond':
      return <>
        <path d="M16 2.2 28.8 16 16 29.8 3.2 16Z" />
        <path d="M16 8.2 23.2 16 16 23.8 8.8 16Z" strokeWidth="1.5" opacity=".82" />
        <path d="M16 12.6 19.4 16 16 19.4 12.6 16Z" stroke="none" fill={`url(#${grad})`} />
        <path d="M16 2.2v3.6M16 26.2v3.6M3.2 16h3.6M25.2 16h3.6" strokeWidth="1.1" opacity=".55" />
      </>
    case 'compass':
      return <>
        <circle cx="16" cy="16" r="11" strokeDasharray="12 3.2" />
        <path d="M16 1.5v5.5m0 18v5.5M1.5 16H7m18 0h5.5" strokeWidth="1.35" />
        <path d="m22.2 9.2-3.9 9.1L9.8 22.8l3.9-9.1Z" />
        <path d="m22.2 9.2-3.9 9.1-4.6-4.6Z" stroke="none" fill={`url(#${grad})`} />
      </>
    case 'globe':
      return <>
        <circle cx="16" cy="16" r="12.2" />
        <ellipse cx="16" cy="16" rx="5.6" ry="12.2" />
        <path d="M3.8 16h24.4M6.7 8.4c4 2.6 14.6 2.6 18.6 0M6.7 23.6c4-2.6 14.6-2.6 18.6 0" strokeWidth="1.15" />
        <circle cx="16" cy="16" r="1.9" fill={`url(#${grad})`} stroke="none" />
      </>
    case 'aperture':
      return <>
        <circle cx="16" cy="16" r="12" />
        {Array.from({ length: 6 }, (_, i) =>
          <path d="m16 4 6.7 11.6" key={i} transform={'rotate(' + (60 * i) + ' 16 16)'} />)}
        <circle cx="16" cy="16" r="2.2" fill={`url(#${grad})`} stroke="none" />
      </>
    case 'hexagon':
      return <>
        <path d="M16 2.5 27.8 9.3v13.4L16 29.5 4.2 22.7V9.3Zm0 0v13.5m0 0 11.8 6.7M16 16 4.2 22.7M4.2 9.3 16 16l11.8-6.7" />
        <circle cx="16" cy="16" r="3" fill={`url(#${grad})`} stroke="none" />
      </>
    case 'workflow':
      return <>
        <path d="M16 10v5m-9 5v-5h18v5" />
        <circle cx="16" cy="6" r="3.8" fill={`url(#${grad})`} stroke="none" />
        <circle cx="7" cy="24" r="3.8" /><circle cx="25" cy="24" r="3.8" />
      </>
    case 'swarm':
      return <>
        <path d="M16 3.5 21.6 6.7v6.4L16 16.3l-5.6-3.2V6.7Z" strokeWidth="1.5" />
        <path d="M10.4 13.1 16 16.3v6.4l-5.6 3.2-5.6-3.2v-6.4Z" strokeWidth="1.5" />
        <path d="M21.6 13.1 27.2 16.3v6.4l-5.6 3.2-5.6-3.2v-6.4Z" strokeWidth="1.5" />
        <circle cx="16" cy="16.3" r="2.7" fill={`url(#${grad})`} stroke="none" />
        <circle cx="16" cy="9.9" r="1.4" fill={`url(#${grad})`} stroke="none" opacity=".9" />
        <circle cx="10.4" cy="19.5" r="1.4" fill={`url(#${grad})`} stroke="none" opacity=".9" />
        <circle cx="21.6" cy="19.5" r="1.4" fill={`url(#${grad})`} stroke="none" opacity=".9" />
      </>
    default:
      return filledBrand(OFFICIAL_PATHS.mcp, grad, 1.02)
  }
}

export function ProviderGlyph({ glyph, provider, agentType }: {
  glyph: string, provider?: string, agentType?: string
}) {
  const id = useId()
  const kind = resolveGlyph(glyph, provider, agentType)
  return <svg className="glyph" viewBox="0 0 32 32" aria-hidden="true" fill="none"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <defs>
      <linearGradient id={id} x1=".1" y1="0" x2=".9" y2="1">
        <stop stopColor="var(--specular)" />
        <stop offset=".52" stopColor="var(--glyph)" />
        <stop offset="1" stopColor="var(--mineral)" />
      </linearGradient>
      {kind === 'core' && <>
        <linearGradient id={id + '-g'} gradientUnits="userSpaceOnUse" x1="7" y1="15.5" x2="11" y2="12">
          <stop stopColor="#08B962" />
          <stop offset="1" stopColor="#08B962" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id + '-r'} gradientUnits="userSpaceOnUse" x1="8" y1="5.5" x2="11.5" y2="11">
          <stop stopColor="#F94543" />
          <stop offset="1" stopColor="#F94543" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id + '-y'} gradientUnits="userSpaceOnUse" x1="3.5" y1="13.5" x2="17.5" y2="12">
          <stop stopColor="#FABC12" />
          <stop offset=".46" stopColor="#FABC12" stopOpacity="0" />
        </linearGradient>
      </>}
    </defs>
    <g stroke={`url(#${id})`}>{emblem(kind, id)}</g>
  </svg>
}
