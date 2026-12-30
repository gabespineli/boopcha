import { ImageIcon } from 'lucide-react'
import './product-art.css'

export function ProductArt({ image }: { image?: string }) {
  return <span className="product-art" aria-hidden="true">
    {image
      ? <span className="product-photo" style={{ backgroundImage: 'url(' + image + ')' }} />
      : <ImageIcon className="product-placeholder" strokeWidth={1.5} />}
  </span>
}
