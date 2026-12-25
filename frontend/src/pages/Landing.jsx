import { ArrowLeftRight, ArrowRight, BarChart3, Check, Code2, Languages, ListChecks, Mic, PenTool, Sparkles, UserPlus, Video } from 'lucide-react'
import { Link } from 'react-router-dom'
import PublicBrand from '../components/PublicBrand'

const categories = [
  { title: 'Programming & Data', text: 'Python, React, SQL, Data Structures', icon: Code2 },
  { title: 'UI/UX & Visual Design', text: 'Figma, Wireframing, Illustration', icon: PenTool },
  { title: 'Languages & Culture', text: 'Spanish, Mandarin, French, ASL', icon: Languages },
  { title: 'Speaking & Writing', text: 'Public Speaking, Debate, Essays', icon: Mic },
  { title: 'Video & Audio', text: 'Premiere Pro, Podcasting, Mixing', icon: Video },
  { title: 'Analytics & Research', text: 'Tableau, Excel, Statistics', icon: BarChart3 },
]

export default function Landing() {
  return (
    <div className="min-h-screen bg-surface-subtle text-on-surface">
      <header className="sticky top-0 z-30 border-b border-outline-variant bg-surface dark:bg-surface-nav">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-4">
          <PublicBrand compact />
          <nav aria-label="Site navigation" className="hidden items-center gap-6 md:flex">
            <a href="#how-it-works" className="text-sm font-semibold text-on-surface-variant hover:text-primary">How It Works</a>
            <a href="#categories" className="text-sm font-semibold text-on-surface-variant hover:text-primary">Explore Skills</a>
            <a href="#benefits" className="text-sm font-semibold text-on-surface-variant hover:text-primary">Benefits</a>
            <a href="#example-exchange" className="text-sm font-semibold text-on-surface-variant hover:text-primary">Example exchange</a>
          </nav>
          <div className="flex items-center gap-3">
            <Link to="/login" className="rounded border border-outline-variant bg-surface px-4 py-2 text-sm font-semibold dark:bg-surface-container hover:bg-surface-container">Log In</Link>
            <Link to="/signup" className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white hover:bg-primary-hover">Get Started</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-outline-variant bg-surface">
          <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-12 lg:items-center lg:py-20">
            <div className="flex flex-col gap-6 lg:col-span-6">
              <span className="inline-flex items-center gap-2 self-start rounded-full bg-secondary px-3.5 py-1.5 text-xs font-semibold text-on-secondary"><Sparkles size={16} />100% Free Student Skill Exchange</span>
              <h1 className="text-balance font-headline text-3xl font-bold leading-tight md:text-display-lg">Learn a Skill. Teach a Skill. Grow Together.</h1>
              <p className="max-w-prose text-pretty text-body-lg text-on-surface-variant">QuickSkill connects college and university students to trade knowledge directly. Teach Python, design, or a language you already know—and learn something new from a peer in return, with zero money involved.</p>
              <div className="flex flex-wrap gap-4">
                <Link to="/signup" className="inline-flex items-center gap-2 rounded bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary-hover">Get Started <ArrowRight size={16} /></Link>
                <Link to="/explore" className="inline-flex items-center gap-2 rounded bg-secondary px-6 py-3 text-sm font-semibold text-on-secondary hover:bg-primary-container">Explore Skills</Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="rounded-xl border border-outline-variant bg-surface-subtle p-3 shadow-sm">
                <img src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=1200&q=80" alt="University students collaborating" className="h-80 w-full rounded-lg object-cover dark:hidden lg:h-96" />
                <img src="/stitch-landing-hero.png" alt="" aria-hidden="true" className="hidden h-80 w-full rounded-lg object-cover dark:block lg:h-96" />
              </div>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 py-16">
          <div className="max-w-2xl"><h2 className="font-headline text-headline-lg font-bold">How It Works</h2><p className="mt-2 text-body-md text-on-surface-variant">Start exchanging skills with fellow students in three simple steps.</p></div>
          <div className="grid gap-6 md:grid-cols-3">
            {[
              [UserPlus, 'Create your profile', 'Sign up, add your college and availability, and introduce yourself to the campus community.'],
              [ListChecks, 'Add skills to teach & learn', 'List the skills you feel confident sharing alongside the topics you want to pick up from peers.'],
              [ArrowLeftRight, 'Match & exchange skills', 'Discover compatible peers, send a free exchange request, chat, and learn together.'],
            ].map(([Icon, title, text]) => (
              <article key={title} className="flex h-full flex-col gap-4 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
                <span className="grid h-11 w-11 place-items-center rounded-md bg-secondary text-on-secondary"><Icon size={20} /></span>
                <h3 className="font-headline text-headline-sm font-semibold">{title}</h3>
                <p className="text-body-md text-on-surface-variant">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="categories" className="border-y border-outline-variant bg-surface">
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-16">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div><h2 className="font-headline text-headline-lg font-bold">Featured Skill Categories</h2><p className="mt-2 text-body-md text-on-surface-variant">Explore popular topics students are teaching and learning right now.</p></div>
              <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">Browse all students <ArrowRight size={16} /></Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {categories.map(({ title, text, icon: Icon }) => (
                <Link key={title} to="/explore" className="flex items-center gap-4 rounded-lg border border-outline-variant bg-surface-subtle p-5 hover:border-primary">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-secondary text-on-secondary"><Icon size={20} /></span>
                  <span><strong className="block text-title-md">{title}</strong><span className="mt-1 block text-body-sm text-on-surface-variant">{text}</span></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section id="benefits" className="mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-12">
          <div className="flex flex-col gap-5 lg:col-span-5">
            <h2 className="font-headline text-headline-lg font-bold">Why Peer-to-Peer Learning Works</h2>
            <p className="text-body-md text-on-surface-variant">Learning from another student removes awkward classroom pressure and turns studying into a collaborative friendship.</p>
            <ul className="flex flex-col gap-4">
              {[
                ['Completely Free, Always', 'No subscriptions, no hourly fees—just mutual knowledge sharing.'],
                ['Skill Matching', 'Find students whose teaching strengths match what you want to learn.'],
                ['Build Your Campus Network', 'Meet motivated peers across majors and universities.'],
              ].map(([title, text]) => (
                <li key={title} className="flex items-start gap-3"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-on-secondary"><Check size={16} /></span><span><strong className="block text-sm">{title}</strong><span className="text-body-sm text-on-surface-variant">{text}</span></span></li>
              ))}
            </ul>
          </div>
          <div id="example-exchange" className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
            {[
              ['Complementary skills', 'One student can teach Python and wants to learn UI/UX. Another can teach UI/UX and wants to learn Python.'],
              ['A shared learning journey', 'After accepting a request, students can coordinate their exchange, schedule sessions, and leave feedback when it is complete.'],
            ].map(([title, description]) => (
              <article key={title} className="flex flex-col justify-between gap-4 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
                <p className="text-body-md text-on-surface">{description}</p>
                <div className="flex items-center gap-3 border-t border-outline-variant pt-4"><span className="grid h-10 w-10 place-items-center rounded-full bg-secondary text-on-secondary"><ArrowLeftRight size={18} /></span><div><strong className="block text-sm">{title}</strong><span className="text-xs text-on-surface-variant">Illustrative example</span></div></div>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-outline-variant bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 sm:flex-row">
          <div className="flex items-center gap-2.5"><span className="grid h-7 w-7 place-items-center rounded bg-primary text-white"><ArrowLeftRight size={16} /></span><strong>QuickSkill</strong><span className="text-sm text-on-surface-variant">• Learn Together. Grow Together.</span></div>
          <nav aria-label="Footer navigation" className="flex gap-6 text-sm text-on-surface-variant"><a href="#how-it-works">About</a><a href="#benefits">Benefits</a><a href="#categories">Skills</a></nav>
        </div>
      </footer>
    </div>
  )
}
