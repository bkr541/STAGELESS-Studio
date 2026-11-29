/** Cinema runtimes read this setting without importing an application store. */
let enabled = false

export const getArrangementChoreographyEnabled = (): boolean => enabled
export const setArrangementChoreographyEnabled = (value: boolean): void => { enabled = value === true }
