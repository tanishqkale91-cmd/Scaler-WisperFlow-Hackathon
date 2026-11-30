import { ButtonLink } from '../components/common/Button'
import { notFoundCopy } from '../content/site'

export function NotFound() {
  return (
    <section className="placeholder-page" aria-labelledby="not-found-title">
      <div className="container">
        <div className="placeholder-panel">
          <h1 id="not-found-title">{notFoundCopy.title}</h1>
          <p>{notFoundCopy.description}</p>
          <ButtonLink to="/">{notFoundCopy.homeLabel}</ButtonLink>
        </div>
      </div>
    </section>
  )
}
