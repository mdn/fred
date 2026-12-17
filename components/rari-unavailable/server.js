import { html } from "@lit-labs/ssr";

import { PageLayout } from "../page-layout/server.js";
import { ServerComponent } from "../server/index.js";

export class RariUnavailable extends ServerComponent {
  /**
   * @param {import("@fred").RariUnavailableContext} context
   */
  render(context) {
    const { rariUrl, errorCode, managedByFred } = context.rariUnavailable;

    return PageLayout.render(
      // @ts-expect-error PageLayout only reads fields this page provides.
      context,
      html`<main id="content" class="rari-unavailable">
        <h1>${context.pageTitle}</h1>
        <p>
          Fred could not connect to Rari at <code>${rariUrl}</code>
          (<code>${errorCode}</code>).
        </p>
        <div class="notecard note">
          <p>
            Rari may still be starting. This page retries automatically, or you
            can <a href="">retry now</a>.
          </p>
        </div>
        ${
          managedByFred
            ? html`<p>
                If this persists, check the Rari terminal output for startup
                errors.
              </p>`
            : html`<div class="notecard tip">
                <p>
                  If Rari is not running yet, start it in a separate terminal:
                </p>
                <pre><code>node --env-file=.env --run rari -- serve</code></pre>
              </div>`
        }
      </main>`,
    );
  }
}
