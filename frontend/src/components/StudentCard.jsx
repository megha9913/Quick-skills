import {
  Check,
  Clock3,
  GraduationCap,
  Heart,
  LoaderCircle,
  MapPin,
  Send,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Avatar from './Avatar'
import StudentRating from './StudentRating'

function SkillList({ label, skills, emptyLabel }) {
  const visibleSkills = skills.slice(0, 4)
  const remaining = skills.length - visibleSkills.length

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-on-surface-variant">
        {label}
      </p>
      {visibleSkills.length ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {visibleSkills.map((skill) => (
            <span
              key={skill.id || skill.skillId || skill.name}
              className="rounded-full bg-primary-container px-3 py-1 text-xs font-medium text-on-primary-container"
            >
              {skill.name}
            </span>
          ))}
          {remaining > 0 && (
            <span className="rounded-full border border-outline-variant px-3 py-1 text-xs text-on-surface-variant">
              +{remaining}
            </span>
          )}
        </div>
      ) : (
        <p className="mt-2 text-sm text-on-surface-variant">{emptyLabel}</p>
      )}
    </div>
  )
}

function ConnectionButton({
  state,
  loading,
  statesLoading,
  statesUnavailable,
  onConnect,
  onAccept,
}) {
  const type = state?.type
  const disabled =
    statesLoading ||
    statesUnavailable ||
    loading ||
    type === 'requestSent' ||
    type === 'connected'
  let label = 'Connect'
  let icon = <Send size={17} />
  let style = 'bg-primary text-white hover:bg-primary-hover'

  if (statesLoading) {
    label = 'Loading...'
    icon = <LoaderCircle size={17} className="animate-spin" />
  } else if (statesUnavailable) {
    label = 'Unavailable'
    icon = <Clock3 size={17} />
  } else if (loading) {
    label = 'Accepting...'
    icon = <LoaderCircle size={17} className="animate-spin" />
  } else if (type === 'requestSent') {
    label = 'Request Sent'
    icon = <Clock3 size={17} />
    style = 'bg-secondary text-on-secondary'
  } else if (type === 'accept') {
    label = 'Accept Request'
    icon = <Check size={17} />
  } else if (type === 'connected') {
    label = 'Connected'
    icon = <Check size={17} />
    style = 'bg-success-container text-success'
  }

  const handleClick = type === 'accept' ? onAccept : onConnect

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      className={`inline-flex h-10 flex-1 items-center justify-center gap-2 rounded px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 ${style}`}
    >
      {icon}
      {label}
    </button>
  )
}

export default function StudentCard({
  student,
  favorite,
  favoritePending,
  connectionState,
  connectionLoading,
  connectionStatesLoading,
  connectionStatesUnavailable,
  onFavorite,
  onConnect,
  onAccept,
}) {
  const teachSkills = student.teachSkills || []
  const learnSkills = student.learnSkills || []

  return (
    <article className="flex h-full min-w-0 flex-col rounded-xl border border-outline-variant bg-surface p-5 shadow-sm transition-shadow hover:shadow-md dark:rounded-lg md:p-6">
      <div className="flex items-start gap-3">
        <Avatar
          name={student.name}
          profileImage={student.profileImage}
          className="h-14 w-14 text-lg"
        />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-headline text-lg font-semibold text-on-surface">
            {student.name}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-on-surface-variant">
            <GraduationCap size={15} className="shrink-0" />
            {student.college || 'College not added'}
          </p>
        </div>
        <button
          type="button"
          onClick={onFavorite}
          disabled={favoritePending}
          aria-label={`${favorite ? 'Remove' : 'Add'} ${student.name} ${favorite ? 'from' : 'to'} favorites`}
          aria-busy={favoritePending}
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${favorite ? 'border-primary bg-primary-container text-primary' : 'border-outline-variant text-on-surface-variant hover:border-primary hover:text-primary'}`}
        >
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      </div>

      <div className="mt-4 border-y border-outline-variant py-3">
        <StudentRating summary={student.ratingSummary} />
      </div>

      <div className="mt-5 grid gap-5">
        <SkillList
          label="Can teach"
          skills={teachSkills}
          emptyLabel="No teaching skills added"
        />
        <SkillList
          label="Wants to learn"
          skills={learnSkills}
          emptyLabel="No learning skills added"
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-x-4 gap-y-2 border-t border-outline-variant pt-4 text-xs text-on-surface-variant">
        {student.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin size={14} />
            {student.location}
          </span>
        )}
        {student.availability && (
          <span className="inline-flex items-center gap-1.5">
            <Clock3 size={14} />
            {student.availability}
          </span>
        )}
      </div>

      <div className="mt-auto flex gap-2 pt-5">
        <ConnectionButton
          state={connectionState}
          loading={connectionLoading}
          statesLoading={connectionStatesLoading}
          statesUnavailable={connectionStatesUnavailable}
          onConnect={onConnect}
          onAccept={onAccept}
        />
        <Link
          to={`/students/${student.id}`}
          className="inline-flex h-10 items-center justify-center rounded border border-outline-variant px-4 text-sm font-semibold text-on-surface hover:border-primary hover:text-primary"
        >
          Profile
        </Link>
      </div>
    </article>
  )
}
