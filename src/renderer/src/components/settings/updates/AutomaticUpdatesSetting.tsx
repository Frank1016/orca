import { useId, useState } from 'react'
import { Info } from 'lucide-react'
import { Button } from '../../ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '../../ui/tooltip'
import { toast } from 'sonner'
import { useTranslate } from '@/i18n/use-translate'
import { useAppStore } from '@/store/index'
import { quietDesktopPolicy } from '../../../../../shared/quiet-desktop-policy'
import { Switch } from '../../ui/switch'
import { SettingsRow } from '../form-controls/SettingsFormControls'
import { SearchableSetting } from '../section-layout/SearchableSetting'
import { getAutomaticUpdatesSettingCopy } from './automatic-updates-copy'

export function AutomaticUpdatesSetting(): React.JSX.Element {
  const t = useTranslate()
  const enabled = useAppStore(
    (state) => quietDesktopPolicy.appUpdates && state.settings?.automaticUpdates === true
  )
  const settingsLoaded = useAppStore((state) => state.settings !== null)
  const updateSettings = useAppStore((state) => state.updateSettingsOrThrow)
  const switchId = useId()
  const [saving, setSaving] = useState(false)
  const { title, description: defaultDescription } = getAutomaticUpdatesSettingCopy(t)
  const description = quietDesktopPolicy.appUpdates
    ? defaultDescription
    : t('settings.quietDesktop.updatesOff', 'In-app updates are disabled in this build.')

  function toggleAutomaticUpdates(): void {
    if (!quietDesktopPolicy.appUpdates) {
      return
    }
    setSaving(true)
    void updateSettings({ automaticUpdates: !enabled })
      .catch(() => {
        toast.error(t('settings.automaticUpdates.saveFailed', 'Could not save automatic updates.'))
      })
      .finally(() => setSaving(false))
  }

  return (
    <SearchableSetting title={title} description={description}>
      <SettingsRow
        label={title}
        htmlFor={switchId}
        labelAccessory={
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={t('settings.automaticUpdates.info', 'About automatic updates')}
              >
                <Info className="size-3.5" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top" sideOffset={4} className="max-w-xs">
              {description}
            </TooltipContent>
          </Tooltip>
        }
        control={
          <Switch
            id={switchId}
            checked={enabled}
            onCheckedChange={toggleAutomaticUpdates}
            disabled={!quietDesktopPolicy.appUpdates || !settingsLoaded || saving}
          />
        }
      />
    </SearchableSetting>
  )
}
