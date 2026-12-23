using NUnit.Framework;

namespace Game.Core.Tests
{
    public class SignalsTests
    {
        private struct Scored
        {
            public int Points;
        }

        [TearDown]
        public void TearDown() => Signals<Scored>.Clear();

        [Test]
        public void Raise_DeliversTheSignalToASubscriber()
        {
            var received = 0;
            Signals<Scored>.Raised += s => received = s.Points;

            Signals<Scored>.Raise(new Scored { Points = 7 });

            Assert.AreEqual(7, received);
        }

        [Test]
        public void Raise_WithNoSubscriber_DoesNothing()
        {
            Assert.DoesNotThrow(() => Signals<Scored>.Raise(new Scored { Points = 1 }));
        }
    }
}
