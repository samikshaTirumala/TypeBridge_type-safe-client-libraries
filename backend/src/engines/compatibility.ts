export type JsonSchemaShape = {
  properties?: Record<string, { type?: string }>
  required?: string[]
  additionalProperties?: boolean | Record<string, unknown>
}

export function checkCompatibility(previous: JsonSchemaShape, next: JsonSchemaShape) {
  const previousProperties = previous.properties ?? {}
  const nextProperties = next.properties ?? {}
  const previousRequired = previous.required ?? []
  const nextRequired = next.required ?? []
  const sharedTypesMatch = Object.keys(previousProperties).every((field) =>
    !(field in nextProperties) || previousProperties[field].type === nextProperties[field].type,
  )
  const oldPropertiesAccepted = Object.keys(previousProperties).every((field) =>
    field in nextProperties || next.additionalProperties !== false,
  )
  const newPropertiesAccepted = Object.keys(nextProperties).every((field) =>
    field in previousProperties || previous.additionalProperties !== false,
  )

  const backwardCompatible = sharedTypesMatch
    && oldPropertiesAccepted
    && previousRequired.every((field) => field in nextProperties)
    && nextRequired.every((field) => previousRequired.includes(field))
  const forwardCompatible = sharedTypesMatch
    && newPropertiesAccepted
    && previousRequired.every((field) => field in nextProperties)

  return { backwardCompatible, forwardCompatible, compatible: backwardCompatible && forwardCompatible }
}