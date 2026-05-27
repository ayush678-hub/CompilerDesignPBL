import type { DefaultNavbarMetadata } from '@/shared/components/types/default-navbar-metadata'
import getMeta from '@/utils/meta'

export default function HeaderLogoOrTitle({
  fallbackLogo,
  customLogo,
  title,
}: Pick<DefaultNavbarMetadata, 'customLogo' | 'title'> & {
  fallbackLogo?: string
}) {
  const { appName } = getMeta('ol-ExposedSettings')
  const logoUrl = customLogo
  const titleText =
    title && title.toLowerCase() !== 'overleaf'
      ? title
      : customLogo
      ? undefined
      : 'TexFlow'

  return (
    <a href="/" aria-label={appName} className="navbar-brand">
      {(customLogo || !title) && (
        <div
          className="navbar-logo"
          style={logoUrl ? { backgroundImage: `url("${logoUrl}")` } : {}}
        />
      )}
      {titleText && (
        <div className="navbar-title">
          <span>{titleText}</span>
        </div>
      )}
    </a>
  )
}
