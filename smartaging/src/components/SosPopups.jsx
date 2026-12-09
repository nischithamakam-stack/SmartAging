export default function SosPopups({ countdown, sent, toast, onSendSos, onCancelSos, onCloseSent }) {
  return (
    <>
      {countdown !== null && (
        <div className="overlay">
          <div className="dialog" role="alertdialog">
            <h2>🆘 Sending SOS in</h2>
            <div className="count">{countdown}</div>
            <p>
              <button type="button" className="btn danger block" data-say="now send" onClick={onSendSos}>
                Send NOW
              </button>
            </p>
            <button type="button" className="btn ghost block" data-say="cancel stop" onClick={onCancelSos}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {sent && (
        <div className="overlay">
          <div className="dialog" role="alertdialog">
            <h2>{sent.wait ? 'Getting your location…' : '✔ Your family has been alerted'}</h2>
            {sent.map && (
              <p>
                <a href={sent.map} target="_blank" rel="noopener noreferrer">
                  📍 Your location
                </a>
              </p>
            )}
            {!sent.wait && (
              <>
                <p>
                  <a className="btn danger block" href="tel:112">
                    🚑 Call 112
                  </a>
                </p>
                <button type="button" className="btn ghost block" data-say="close" onClick={onCloseSent}>
                  OK
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <div className={`toast${toast ? ' on' : ''}`} role="status">{toast}</div>
    </>
  );
}