export function safeProfile(user, includeEmail = false) {
  const profile = {
    id: user._id.toString(),
    name: user.name,
    profileImage: user.profileImage,
    location: user.location,
    college: user.college,
    about: user.about,
    languages: user.languages,
    availability: user.availability,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }

  if (includeEmail) {
    profile.email = user.email
  }

  return profile
}

export function formatSkillEntry(entry) {
  return {
    id: entry._id.toString(),
    skillId: entry.skillId._id.toString(),
    name: entry.skillId.name,
    category: entry.skillId.category,
    type: entry.type,
    proficiencyLevel: entry.proficiencyLevel,
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  }
}
