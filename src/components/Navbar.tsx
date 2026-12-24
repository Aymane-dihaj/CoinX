import { SiteNav } from './SiteNav'

/** Fixed bar for the pages that have not been redesigned yet. */
const Navbar = () => (
  <div className="fixed inset-x-0 top-0 z-40 bg-black/90">
    <SiteNav />
  </div>
)

export default Navbar
