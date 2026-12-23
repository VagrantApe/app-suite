using System;

namespace Game.Core
{
    /// <summary>
    /// Typed message channel between features. A feature declares its message
    /// struct in Game.Core and raises it here; other features subscribe.
    /// Features never reference each other's assemblies.
    /// </summary>
    public static class Signals<T>
    {
        public static event Action<T> Raised;

        public static void Raise(T signal) => Raised?.Invoke(signal);

        public static void Clear() => Raised = null;
    }
}
