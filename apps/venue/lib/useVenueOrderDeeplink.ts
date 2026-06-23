import { useEffect } from 'react'
import * as Linking from 'expo-linking'
import { router, type Href } from 'expo-router'
import { parseOrderSessionDeeplink } from '@sol/shared'

/** Opens `/order/:id` when the app is launched via `venue://order/<uuid>`. */
export function useVenueOrderDeeplink() {
  useEffect(() => {
    function openFromUrl(url: string) {
      const id = parseOrderSessionDeeplink(url)
      if (id) router.push(`/order/${id}` as Href)
    }

    void Linking.getInitialURL().then((url) => {
      if (url) openFromUrl(url)
    })

    const sub = Linking.addEventListener('url', (event) => openFromUrl(event.url))
    return () => sub.remove()
  }, [])
}
