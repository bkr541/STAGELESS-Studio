import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { applyCinema2FakeDiamondMaterial, CINEMA2_FAKE_DIAMOND_PROFILE } from './Cinema2FakeDiamondMaterial'

describe('supplied fake diamond material', () => {
  it('leaves every unmarked original material untouched', () => {
    const m = new THREE.MeshPhysicalMaterial({ sheen: 1, sheenColorMap: new THREE.Texture() })
    const hook = m.onBeforeCompile, original = m.toJSON()
    applyCinema2FakeDiamondMaterial(THREE, m)
    expect(m.onBeforeCompile).toBe(hook); expect(m.toJSON()).toEqual(original)
  })
  it('preserves preceding hooks, applies once, and reinstalls on independent clones', () => {
    const m = new THREE.MeshPhysicalMaterial({ sheen: 1, sheenColorMap: new THREE.Texture() })
    m.userData.cinema2MaterialProfile = CINEMA2_FAKE_DIAMOND_PROFILE
    const previous = vi.fn(); m.onBeforeCompile = previous
    applyCinema2FakeDiamondMaterial(THREE, m)
    const hook = m.onBeforeCompile, key = m.customProgramCacheKey()
    applyCinema2FakeDiamondMaterial(THREE, m)
    expect(m.onBeforeCompile).toBe(hook)
    const shader = { fragmentShader: 'void main() {\n#include <lights_physical_fragment>\n}' }
    m.onBeforeCompile(shader as never, {} as never)
    expect(previous).toHaveBeenCalledOnce()
    expect(shader.fragmentShader).toContain('cross(c2Normal, c2Reflection)')
    expect(shader.fragmentShader).toContain('2.4100000858')
    expect(shader.fragmentShader).not.toContain('material.sheenColor *= texture2D')
    expect(m.sheenColorMap!.colorSpace).toBe(THREE.NoColorSpace)
    const clone = m.clone(); applyCinema2FakeDiamondMaterial(THREE, clone)
    expect(clone.customProgramCacheKey()).toContain(CINEMA2_FAKE_DIAMOND_PROFILE)
    expect(key).toContain(CINEMA2_FAKE_DIAMOND_PROFILE)
    expect(clone.sheenColorMap).toBe(m.sheenColorMap)
  })
})
