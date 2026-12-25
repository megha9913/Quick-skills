import { useEffect, useRef, useState } from 'react'
import { SKILL_CATEGORIES } from '../constants/skillCategories'
import {
  BookOpen,
  Clock,
  GraduationCap,
  Heart,
  MapPin,
  Pencil,
  Plus,
  X,
} from 'lucide-react'
import { useLocation, useParams } from 'react-router-dom'
import { useAuth } from '../useAuth'
import { getApiErrorMessage } from '../services/apiClient'
import {
  addMySkill,
  getMyProfile,
  getMySkills,
  getPublicProfile,
  removeMySkill,
  updateMySkill,
  updateMyProfile,
  uploadMyProfilePhoto,
  removeMyProfilePhoto,
} from '../services/userService'
import ExchangeRequestDialog from '../components/ExchangeRequestDialog'
import ReviewSummary from '../components/ReviewSummary'
import Avatar from '../components/Avatar'
import { useAppState } from '../useAppState'

const EMPTY_PROFILE = {
  name: '',
  location: '',
  college: '',
  about: '',
  languages: [],
  availability: '',
  profileImage: '',
}

export default function Profile({ skillsMode: _skillsMode = false }) {
  const location = useLocation()
  const { id: publicUserId } = useParams()
  const { user, updateUser } = useAuth()
  const {
    isFavorite,
    favoritePendingIds,
    toggleFavorite,
  } = useAppState()
  const [profile, setProfile] = useState(null)
  const [teaching, setTeaching] = useState([])
  const [learning, setLearning] = useState([])
  const [profileOwnerId, setProfileOwnerId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [profileRetryKey, setProfileRetryKey] = useState(0)
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [skillModal, setSkillModal] = useState(null)
  const [skillSubmitting, setSkillSubmitting] = useState(false)
  const [skillError, setSkillError] = useState('')
  const [editingSkill, setEditingSkill] = useState(null)
  const [skillEditSubmitting, setSkillEditSubmitting] = useState(false)
  const [skillEditError, setSkillEditError] = useState('')
  const [requestDialog, setRequestDialog] = useState(false)
  const [requestSuccess, setRequestSuccess] = useState('')
  const [favoriteError, setFavoriteError] = useState('')
  const [photoModal, setPhotoModal] = useState(false)
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState('')
  const [photoSaving, setPhotoSaving] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const galleryInputRef = useRef(null)
  const cameraInputRef = useRef(null)
  const currentUserIdRef = useRef(user?.id)

  useEffect(() => {
    currentUserIdRef.current = user?.id
  }, [user?.id])

  const isPublicProfile = Boolean(publicUserId)

  useEffect(() => {
    let active = true
    const requestUserId = user?.id

    async function loadProfile() {
      setProfile(null)
      setTeaching([])
      setLearning([])
      setProfileOwnerId(null)
      setLoading(true)
      setError('')
      setStatus('')
      setEditing(false)
      setSkillModal(null)
      setSkillError('')
      setEditingSkill(null)
      setSkillEditError('')
      setPhotoModal(false)
      setPhotoFile(null)
      setPhotoPreview('')
      setPhotoError('')
      setRequestDialog(false)
      setRequestSuccess('')
      setFavoriteError('')

      try {
        if (publicUserId) {
          const publicProfile = await getPublicProfile(publicUserId)
          if (!active || currentUserIdRef.current !== requestUserId) return
          setProfile(publicProfile)
          setTeaching(publicProfile.teachSkills || [])
          setLearning(publicProfile.learnSkills || [])
          setProfileOwnerId(publicUserId)
          return
        }

        const ownProfile = await getMyProfile()
        if (!active || currentUserIdRef.current !== requestUserId) return
        setProfile(ownProfile)
        setTeaching(ownProfile.teachSkills || [])
        setLearning(ownProfile.learnSkills || [])
        setProfileOwnerId(requestUserId)
      } catch (requestError) {
        if (active && currentUserIdRef.current === requestUserId) {
          setError(getApiErrorMessage(requestError))
        }
      } finally {
        if (active && currentUserIdRef.current === requestUserId) {
          setLoading(false)
        }
      }
    }

    loadProfile()
    return () => {
      active = false
    }
  }, [publicUserId, profileRetryKey, user?.id])

  useEffect(() => {
    if (!loading && (location.hash === '#skills' || _skillsMode)) {
      document.getElementById('skills')?.scrollIntoView({ block: 'start' })
    }
  }, [location.hash, _skillsMode, loading])

  const privateProfileIsCurrent =
    isPublicProfile || profileOwnerId === user?.id
  const displayedTeaching = privateProfileIsCurrent ? teaching : []
  const displayedLearning = privateProfileIsCurrent ? learning : []

  const refreshSkills = async (expectedUserId = user?.id) => {
    const skills = await getMySkills()
    if (isPublicProfile || currentUserIdRef.current !== expectedUserId) return
    setTeaching(skills.teachSkills)
    setLearning(skills.learnSkills)
    setProfileOwnerId(expectedUserId)
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    const requestUserId = user?.id
    setSavingProfile(true)
    setError('')
    setStatus('')

    const data = new FormData(event.currentTarget)
    const updates = {
      name: data.get('name').trim(),
      location: data.get('location').trim(),
      college: data.get('college').trim(),
      about: data.get('about').trim(),
      languages: data
        .get('languages')
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
      availability: data.get('availability').trim(),
    }

    try {
      const updatedProfile = await updateMyProfile(updates)
      if (currentUserIdRef.current !== requestUserId) return
      setProfile(updatedProfile)
      setTeaching(updatedProfile.teachSkills || [])
      setLearning(updatedProfile.learnSkills || [])
      setProfileOwnerId(requestUserId)
      updateUser({
        name: updatedProfile.name,
        profileImage: updatedProfile.profileImage,
      })
      setEditing(false)
      setStatus('Profile updated successfully.')
    } catch (requestError) {
      if (currentUserIdRef.current === requestUserId) {
        setError(getApiErrorMessage(requestError))
      }
    } finally {
      if (currentUserIdRef.current === requestUserId) {
        setSavingProfile(false)
      }
    }
  }

  const submitSkill = async (event) => {
    event.preventDefault()
    const requestUserId = user?.id
    setSkillError('')
    setSkillSubmitting(true)

    const data = new FormData(event.currentTarget)
    const skill = {
      name: data.get('name').trim(),
      category: data.get('category').trim(),
      type: skillModal,
      proficiencyLevel: data.get('proficiencyLevel'),
    }
    const currentSkills =
      skillModal === 'teach' ? displayedTeaching : displayedLearning

    if (
      currentSkills.some(
        (item) => item.name.toLowerCase() === skill.name.toLowerCase(),
      )
    ) {
      setSkillError('This skill is already added for the selected type.')
      setSkillSubmitting(false)
      return
    }

    try {
      await addMySkill(skill)
      await refreshSkills(requestUserId)
      if (currentUserIdRef.current !== requestUserId) return
      setSkillModal(null)
      setStatus('Skill added successfully.')
    } catch (requestError) {
      if (currentUserIdRef.current === requestUserId) {
        setSkillError(getApiErrorMessage(requestError))
      }
    } finally {
      if (currentUserIdRef.current === requestUserId) {
        setSkillSubmitting(false)
      }
    }
  }

  const selectPhoto = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    setPhotoError('')
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
  }

  const closePhotoModal = () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview)
    setPhotoPreview('')
    setPhotoFile(null)
    setPhotoError('')
    setPhotoModal(false)
  }

  const savePhoto = async () => {
    if (!photoFile) {
      setPhotoError('Select an image first.')
      return
    }
    const requestUserId = user?.id
    setPhotoSaving(true)
    setPhotoError('')
    try {
      const profileImage = await uploadMyProfilePhoto(photoFile)
      if (currentUserIdRef.current !== requestUserId) return
      setProfile((current) => ({ ...current, profileImage }))
      updateUser({ profileImage })
      closePhotoModal()
      setStatus('Profile photo updated successfully.')
    } catch (requestError) {
      if (currentUserIdRef.current === requestUserId) {
        setPhotoError(getApiErrorMessage(requestError))
      }
    } finally {
      if (currentUserIdRef.current === requestUserId) {
        setPhotoSaving(false)
      }
    }
  }

  const removePhoto = async () => {
    const requestUserId = user?.id
    setPhotoSaving(true)
    setPhotoError('')
    try {
      await removeMyProfilePhoto()
      if (currentUserIdRef.current !== requestUserId) return
      setProfile((current) => ({ ...current, profileImage: '' }))
      updateUser({ profileImage: '' })
      closePhotoModal()
      setStatus('Profile photo removed.')
    } catch (requestError) {
      if (currentUserIdRef.current === requestUserId) {
        setPhotoError(getApiErrorMessage(requestError))
      }
    } finally {
      if (currentUserIdRef.current === requestUserId) {
        setPhotoSaving(false)
      }
    }
  }

  const deleteSkill = async (skill) => {
    const requestUserId = user?.id
    setError('')
    setStatus('')
    try {
      await removeMySkill(skill.id)
      await refreshSkills(requestUserId)
      if (currentUserIdRef.current !== requestUserId) return
      setStatus('Skill removed successfully.')
    } catch (requestError) {
      if (currentUserIdRef.current === requestUserId) {
        setError(getApiErrorMessage(requestError))
      }
    }
  }

  const saveSkillEdit = async (event) => {
    event.preventDefault()
    if (!editingSkill || skillEditSubmitting) return

    const requestUserId = user?.id
    const data = new FormData(event.currentTarget)
    setSkillEditError('')
    setSkillEditSubmitting(true)

    try {
      await updateMySkill(editingSkill.id, {
        proficiencyLevel: data.get('proficiencyLevel'),
      })
      await refreshSkills(requestUserId)
      if (currentUserIdRef.current !== requestUserId) return
      setEditingSkill(null)
      setStatus('Skill updated successfully.')
    } catch (requestError) {
      if (currentUserIdRef.current === requestUserId) {
        setSkillEditError(getApiErrorMessage(requestError))
      }
    } finally {
      if (currentUserIdRef.current === requestUserId) {
        setSkillEditSubmitting(false)
      }
    }
  }

  const openSkillModal = (type) => {
    setSkillError('')
    setSkillModal(type)
  }

  if (loading) {
    return (
      <div className="grid min-h-[60vh] place-items-center text-sm text-on-surface-variant">
        Loading profile...
      </div>
    )
  }

  if (!profile) {
    return (
      <div role="alert" className="rounded-lg border border-error-container bg-error-container p-5 text-sm text-on-error-container">
        <p>{error || 'Profile not found.'}</p>
        {error && (
          <button
            type="button"
            onClick={() => {
              setLoading(true)
              setError('')
              setProfileRetryKey((current) => current + 1)
            }}
            className="mt-3 font-semibold"
          >
            Retry
          </button>
        )}
      </div>
    )
  }

  const displayProfile = { ...EMPTY_PROFILE, ...profile }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      {error && <p role="alert" className="rounded border border-error-container bg-error-container p-3 text-sm text-on-error-container">{error}</p>}
      {status && <p role="status" className="rounded border border-success-container bg-success-container p-3 text-sm text-on-success-container">{status}</p>}

      <section className="flex flex-col justify-between gap-6 rounded-lg border border-outline-variant bg-surface p-6 shadow-sm sm:flex-row sm:items-center lg:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={displayProfile.name} profileImage={displayProfile.profileImage} className="h-24 w-24 text-2xl" />
          {!isPublicProfile && (
            <button type="button" onClick={() => setPhotoModal(true)} className="rounded border border-outline-variant px-3 py-2 text-sm font-semibold hover:border-primary">
              Change Photo
            </button>
          )}
          <div>
            <h2 className="font-headline text-headline-lg font-bold">{displayProfile.name}</h2>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-on-surface-variant">
              {displayProfile.college && <span className="flex items-center gap-1.5"><GraduationCap size={17} className="text-primary" />{displayProfile.college}</span>}
              {displayProfile.location && <span className="flex items-center gap-1.5"><MapPin size={17} className="text-primary" />{displayProfile.location}</span>}
            </div>
          </div>
        </div>
        {!isPublicProfile ? (
          <button onClick={() => setEditing(true)} className="inline-flex items-center gap-2 self-start rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white sm:self-center"><Pencil size={16} />Edit Profile</button>
        ) : publicUserId !== user?.id ? (
          <div className="flex flex-col items-end gap-2">
            <div className="flex gap-2">
              <button
                onClick={async () => {
                  setFavoriteError('')
                  try {
                    await toggleFavorite(publicUserId)
                  } catch (requestError) {
                    setFavoriteError(getApiErrorMessage(requestError))
                  }
                }}
                disabled={favoritePendingIds.includes(publicUserId)}
                className={`inline-flex items-center gap-2 rounded px-4 py-2.5 text-sm font-semibold ${isFavorite(publicUserId) ? 'bg-secondary text-on-secondary' : 'border border-outline-variant'}`}
              >
                <Heart size={16} fill={isFavorite(publicUserId) ? 'currentColor' : 'none'} />
                {isFavorite(publicUserId) ? 'Favorited' : 'Favorite'}
              </button>
              <button onClick={() => setRequestDialog(true)} className="inline-flex items-center gap-2 self-start rounded bg-primary px-5 py-2.5 text-sm font-semibold text-white sm:self-center">Send Exchange Request</button>
            </div>
            {favoriteError && <p role="alert" className="text-sm text-error">{favoriteError}</p>}
          </div>
        ) : null}
      </section>

      <section className="grid gap-6 lg:grid-cols-3">
        <article className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm lg:col-span-2">
          <h3 className="font-headline text-lg font-semibold">About Me</h3>
          <p className="mt-3 text-sm text-on-surface-variant">{displayProfile.about || 'No profile description added yet.'}</p>
        </article>
        <article className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
          <h3 className="font-headline text-lg font-semibold">Profile Details</h3>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4"><dt className="text-on-surface-variant">Languages</dt><dd className="text-right">{displayProfile.languages.length ? displayProfile.languages.join(', ') : 'Not added'}</dd></div>
            <div className="flex justify-between gap-4"><dt className="text-on-surface-variant">Availability</dt><dd className="text-right">{displayProfile.availability || 'Not added'}</dd></div>
          </dl>
        </article>
      </section>

      <section id="skills" className="grid gap-6 md:grid-cols-2">
        <SkillSection title="Skills I Can Teach" skills={displayedTeaching} type="teach" onAdd={!isPublicProfile ? openSkillModal : null} onEdit={!isPublicProfile ? setEditingSkill : null} onRemove={!isPublicProfile ? deleteSkill : null} />
        <SkillSection title="Skills I Want to Learn" skills={displayedLearning} type="learn" onAdd={!isPublicProfile ? openSkillModal : null} onEdit={!isPublicProfile ? setEditingSkill : null} onRemove={!isPublicProfile ? deleteSkill : null} />
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
          <h3 className="flex items-center gap-2 font-headline text-lg font-semibold"><Clock size={18} className="text-primary" />Available Days & Timings</h3>
          <p className="mt-4 rounded bg-surface-subtle p-3 text-sm text-on-surface-variant">{displayProfile.availability || 'No availability has been added.'}</p>
        </article>
        <ReviewSummary userId={publicUserId || user?.id} />
      </section>

      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-on-surface/50 dark:bg-black/60 p-4" role="dialog" aria-modal="true">
          <form onSubmit={saveProfile} className="w-full max-w-lg rounded-lg border border-outline-variant bg-surface p-6 shadow-xl">
            <div className="flex justify-between"><h2 className="font-headline text-lg font-bold">Edit Profile</h2><button type="button" onClick={() => setEditing(false)} aria-label="Close"><X size={20} /></button></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm">Full Name<input name="name" required minLength={2} maxLength={100} defaultValue={displayProfile.name} className="mt-1 h-10 w-full rounded border border-outline-variant px-3" /></label>
              <label className="text-sm">Location<input name="location" maxLength={100} defaultValue={displayProfile.location} className="mt-1 h-10 w-full rounded border border-outline-variant px-3" /></label>
            </div>
            <label className="mt-4 block text-sm">College / University<input name="college" maxLength={100} defaultValue={displayProfile.college} className="mt-1 h-10 w-full rounded border border-outline-variant px-3" /></label>
            <label className="mt-4 block text-sm">About Me<textarea name="about" maxLength={2000} defaultValue={displayProfile.about} rows={3} className="mt-1 w-full rounded border border-outline-variant p-3" /></label>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm">Languages<input name="languages" defaultValue={displayProfile.languages.join(', ')} placeholder="English, Spanish" className="mt-1 h-10 w-full rounded border border-outline-variant px-3" /></label>
              <label className="text-sm">Availability<input name="availability" maxLength={100} defaultValue={displayProfile.availability} placeholder="Weekdays 5–8 PM" className="mt-1 h-10 w-full rounded border border-outline-variant px-3" /></label>
            </div>
            <div className="mt-5 flex justify-end gap-3"><button type="button" onClick={() => setEditing(false)} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={savingProfile} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{savingProfile ? 'Saving...' : 'Save Changes'}</button></div>
          </form>
        </div>
      )}

      {photoModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-on-surface/50 dark:bg-black/60 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md rounded-lg border border-outline-variant bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-lg font-bold">Profile Photo</h2>
              <button type="button" onClick={closePhotoModal} aria-label="Close"><X size={20} /></button>
            </div>
            <div className="mt-5 grid place-items-center">
              {photoPreview ? (
                <img src={photoPreview} alt="Selected profile preview" className="h-40 w-40 rounded-full object-cover" />
              ) : (
                <Avatar name={displayProfile.name} profileImage={displayProfile.profileImage} className="h-40 w-40 text-4xl" />
              )}
            </div>
            <input ref={galleryInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={selectPhoto} className="hidden" />
            <input ref={cameraInputRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={selectPhoto} className="hidden" />
            <div className="mt-5 flex flex-wrap gap-2">
              <button type="button" onClick={() => galleryInputRef.current?.click()} className="rounded border border-outline-variant px-3 py-2 text-sm">Choose from gallery</button>
              <button type="button" onClick={() => cameraInputRef.current?.click()} className="rounded border border-outline-variant px-3 py-2 text-sm">Take photo</button>
            </div>
            {photoError && <p role="alert" className="mt-4 text-sm text-error">{photoError}</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              {displayProfile.profileImage && <button type="button" disabled={photoSaving} onClick={removePhoto} className="mr-auto rounded px-3 py-2 text-sm text-error">Remove Photo</button>}
              <button type="button" onClick={closePhotoModal} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel</button>
              <button type="button" disabled={!photoFile || photoSaving} onClick={savePhoto} className="rounded bg-primary px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{photoSaving ? 'Saving...' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {skillModal && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-on-surface/50 dark:bg-black/60 p-4" role="dialog" aria-modal="true">
          <form onSubmit={submitSkill} className="w-full max-w-lg rounded-lg border border-outline-variant bg-surface p-6 shadow-xl">
            <div className="flex justify-between"><h2 className="font-headline text-lg font-bold">Add {skillModal === 'teach' ? 'Teaching' : 'Learning'} Skill</h2><button type="button" onClick={() => setSkillModal(null)} aria-label="Close"><X size={20} /></button></div>
            <div className="mt-5 grid gap-4">
              <label className="text-sm">Skill Name<input name="name" required minLength={2} maxLength={100} className="mt-1 h-10 w-full rounded border border-outline-variant px-3" /></label>
              <label className="text-sm">Category
                <select name="category" required defaultValue="" className="mt-1 h-10 w-full rounded border border-outline-variant px-3">
                  <option value="" disabled>Select a category</option>
                  {SKILL_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                </select>
              </label>
              <label className="text-sm">Proficiency<select name="proficiencyLevel" required defaultValue="" className="mt-1 h-10 w-full rounded border border-outline-variant px-3"><option value="" disabled>Select a level</option><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="advanced">Advanced</option><option value="expert">Expert</option></select></label>
            </div>
            {skillError && <p role="alert" className="mt-4 text-sm text-error">{skillError}</p>}
            <div className="mt-5 flex justify-end gap-3"><button type="button" onClick={() => setSkillModal(null)} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel</button><button type="submit" disabled={skillSubmitting} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{skillSubmitting ? 'Adding...' : 'Add Skill'}</button></div>
          </form>
        </div>
      )}

      {editingSkill && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-on-surface/50 dark:bg-black/60 p-4" role="dialog" aria-modal="true">
          <form onSubmit={saveSkillEdit} className="w-full max-w-md rounded-lg border border-outline-variant bg-surface p-6 shadow-xl">
            <div className="flex justify-between">
              <h2 className="font-headline text-lg font-bold">Edit {editingSkill.name}</h2>
              <button type="button" onClick={() => setEditingSkill(null)} aria-label="Close"><X size={20} /></button>
            </div>
            <label className="mt-5 block text-sm">
              Proficiency
              <select name="proficiencyLevel" required defaultValue={editingSkill.proficiencyLevel} className="mt-1 h-10 w-full rounded border border-outline-variant px-3">
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </label>
            {skillEditError && <p role="alert" className="mt-4 text-sm text-error">{skillEditError}</p>}
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" onClick={() => setEditingSkill(null)} className="rounded border border-outline-variant px-4 py-2 text-sm">Cancel</button>
              <button type="submit" disabled={skillEditSubmitting} className="rounded bg-primary px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">{skillEditSubmitting ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </form>
        </div>
      )}

      {requestDialog && (
        <ExchangeRequestDialog
          target={{ id: publicUserId, name: displayProfile.name }}
          onClose={() => setRequestDialog(false)}
          onSuccess={() => {
            setRequestSuccess(`Exchange request sent to ${displayProfile.name}.`)
            window.setTimeout(() => setRequestSuccess(''), 3000)
          }}
        />
      )}
      {requestSuccess && <div role="status" className="fixed bottom-6 right-6 rounded bg-on-surface px-4 py-3 text-sm text-white shadow-lg">{requestSuccess}</div>}
    </div>
  )
}

function SkillSection({ title, skills, type, onAdd, onEdit, onRemove }) {
  return (
    <article className="rounded-lg border border-outline-variant bg-surface p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-headline text-lg font-semibold"><BookOpen size={18} className="text-primary" />{title}</h3>
        {onAdd && <button onClick={() => onAdd(type)} aria-label={`Add ${title}`} className="grid h-8 w-8 place-items-center rounded border border-outline-variant text-primary"><Plus size={16} /></button>}
      </div>
      {skills.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No skills added yet.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {skills.map((skill) => (
            <span key={skill.id} className="inline-flex items-center gap-1 rounded-full bg-primary-container px-3 py-1.5 text-sm text-on-primary-container">
              {skill.name}<span className="text-xs opacity-70">• {skill.proficiencyLevel}</span>
              {onEdit && <button type="button" onClick={() => onEdit(skill)} aria-label={`Edit ${skill.name} proficiency`}><Pencil size={13} /></button>}
              {onRemove && <button onClick={() => onRemove(skill)} aria-label={`Remove ${skill.name}`}><X size={13} /></button>}
            </span>
          ))}
        </div>
      )}
    </article>
  )
}
