import { serve } from './service.mjs'
import models from '../dist/assemblies.js'
import html from '../dist/hosted.html'

// No configured digest means the privileged sync endpoint stays closed.
export default {
  fetch: (request, env) =>
    serve(request, env.DB, __REVIEW_DIGEST__, html, __DISCOVERY_PUBLIC__, models),
}
