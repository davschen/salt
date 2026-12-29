piece of 1 MB 0 308 bytes=0-1048575 800 ms
piece of 1 MB 1 308 bytes=0-2097151 666 ms
piece of 1 MB 2 308 bytes=0-3145727 685 ms
after a cut in the 4th piece 308 bytes=0-3145727
after a cut 20 MB into the rest 308 bytes=0-13631487
plain put, cut 0.5 s after sent 1.4MB: +0s 308 nothing, +3s 308 nothing, +10s 308 nothing
with range sent 20MB: +0s 308 bytes=0-10485759, +3s 308 bytes=0-10485759, +10s 308 bytes=0-10485759
plain sent 6MB: +0s 308 nothing, +3s 308 nothing, +10s 308 nothing
plain sent 10MB: +0s 308 nothing, +3s 308 nothing, +10s 308 nothing
plain sent 20MB: +0s 308 bytes=0-10485759, +3s 308 bytes=0-10485759, +10s 308 bytes=0-10485759
plain sent 33MB: +0s 308 bytes=0-31457279, +3s 308 bytes=0-31457279, +10s 308 bytes=0-31457279
plain put, cut 5 s after sent 1.4MB: +0s 308 nothing, +3s 308 nothing, +10s 308 nothing