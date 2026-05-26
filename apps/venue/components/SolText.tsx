import type { ComponentProps } from 'react'
import { Text as UiText } from '@expo/ui'

import Colors from '@/constants/Colors'
import { useColorScheme } from '@/components/useColorScheme'

type Props = ComponentProps<typeof UiText>

/** @expo/ui Text with readable foreground for the active light/dark scheme (incl. web). */
export function SolText({ textStyle, ...rest }: Props) {
  const scheme = useColorScheme()
  return (
    <UiText
      {...rest}
      textStyle={{
        color: Colors[scheme].text,
        ...textStyle,
      }}
    />
  )
}
