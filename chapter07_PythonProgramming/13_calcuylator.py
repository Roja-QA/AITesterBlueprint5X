class calc:
    a = None
    b = None

    ##default constructor
    def __init__(self):
        self.a = None
        self.b = None

    ##Addition
    def add(self, a, b):
        self.a = a
        self.b = b
        return self.a + self.b

    #substraction
    def sub(self, a, b):
        self.a = a
        self.b = b
        return self.a - self.b

    #multiplication
    def mul(self, a, b):
        self.a = a
        self.b = b
        return self.a * self.b

    #Division
    def div(self, a, b):
        self.a = a
        self.b = b
        if self.b == 0:
            return "Cannot divide by zero"
        return self.a / self.b

    # Modulus
    def mod(self, a, b):
        self.a = a
        self.b = b
        return self.a % self.b


#object creation
c1 = calc()
print("addition:", c1.add(10, 20))
print("subtraction:", c1.sub(20, 10))
print("multiplication:", c1.mul(10, 20))
print("division:", c1.div(20, 10))
print("modulus:", c1.mod(20, 10))
#print("Values:")
print("Value of a:", c1.a)
print("Value of b:", c1.b)