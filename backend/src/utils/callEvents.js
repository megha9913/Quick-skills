export function emitCallEvent(io, userIds, eventName, call) {
  if (!io || !call) {
    return
  }

  const ids = Array.isArray(userIds) ? userIds : [userIds]
  const rooms = [...new Set(ids.map((id) => `user:${id.toString()}`))]
  io.to(rooms).emit(eventName, call)
}
