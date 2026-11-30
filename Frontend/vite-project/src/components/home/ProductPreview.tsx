import { Icon } from '../common/Icon'
import { homeCopy } from '../../content/homepage'

export function ProductPreview() {
  return (
    <figure className="preview-shell" aria-label={homeCopy.previewAccessibleLabel}>
      <div className="preview-window">
        <div className="preview-topbar">
          <div className="preview-title">
            {homeCopy.previewTitle}
            <small>{homeCopy.previewSubtitle}</small>
          </div>
          <span className="planned-label">{homeCopy.plannedFlow}</span>
        </div>

        <div className="preview-participants">
          <div className="participant">
            <span className="participant-mark" aria-hidden="true">
              <Icon name="users" size={16} />
            </span>
            <span className="participant-copy">
              {homeCopy.seller}
              <small>Marathi · <span lang="mr-IN">मराठी</span></small>
            </span>
          </div>
          <div className="participant">
            <span className="participant-mark" aria-hidden="true">
              <Icon name="users" size={16} />
            </span>
            <span className="participant-copy">
              {homeCopy.buyer}
              <small>Hindi · <span lang="hi-IN">हिन्दी</span></small>
            </span>
          </div>
        </div>

        <div className="preview-conversation">
          <div className="preview-message">
            <span className="message-label">{homeCopy.originalMessage}</span>
            {homeCopy.sellerMessage}
          </div>
          <div className="preview-message preview-message--right">
            <span className="message-label">{homeCopy.buyerResponse}</span>
            {homeCopy.buyerMessage}
          </div>
        </div>

        <div className="preview-summary">
          <span className="participant-mark" aria-hidden="true">
            <Icon name="shield" size={17} />
          </span>
          <p>
            <strong>{homeCopy.reviewTermsTitle}</strong>
            {homeCopy.reviewTermsDescription}
          </p>
        </div>
      </div>
      <figcaption className="preview-disclaimer">{homeCopy.previewDisclaimer}</figcaption>
    </figure>
  )
}
