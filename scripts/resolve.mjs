// El alias de tsconfig también debe funcionar al ejecutar las pruebas fuera de Next.
export function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/lib/")) {
    const path = new URL("../" + specifier.slice(2) + ".ts", import.meta.url);
    return nextResolve(path.href, context);
  }
  return nextResolve(specifier, context);
}
