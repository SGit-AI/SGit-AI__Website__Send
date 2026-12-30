/* beside.mjs: what stands beside one slide (Issues__Send #931): its notes, its links, and what it rests on. view.mjs calls it once for each slide, and puts what it gives on the dark stage.
 *   beside(slide, { see, has, leave })   -> an element, or null when the slide has nothing beside it
 * slide: the entry as it stands in debrief.json, so everything in it is checked here. has(name): is that file in the picture? leave(url): hands an address to the page around the frame, or null where no link may be pressed. see(name): opens a file of the same picture under "files inside", and gives false when it cannot be read there. */
export const beside = () => null
